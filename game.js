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
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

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

function drawSky(time) {
  const sky = context.createLinearGradient(0, 0, 0, 440);
  sky.addColorStop(0, "#152331");
  sky.addColorStop(0.48, "#35414a");
  sky.addColorStop(0.78, "#bd6550");
  sky.addColorStop(1, "#f09a5c");
  context.fillStyle = sky;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const haze = context.createRadialGradient(940, 282, 10, 940, 282, 400);
  haze.addColorStop(0, "rgba(255, 177, 107, 0.38)");
  haze.addColorStop(1, "rgba(255, 177, 107, 0)");
  context.fillStyle = haze;
  context.fillRect(500, 60, 720, 530);

  for (let index = 0; index < 45; index += 1) {
    const x = (index * 197 + 29) % WIDTH;
    const y = (index * 83 + 31) % 205;
    const twinkle = 0.23 + ((Math.sin(time * 0.0007 + index) + 1) * 0.2);
    context.fillStyle = `rgba(238, 226, 208, ${twinkle})`;
    context.fillRect(x, y, index % 8 === 0 ? 2 : 1, index % 8 === 0 ? 2 : 1);
  }

  const sun = context.createRadialGradient(949, 229, 8, 949, 229, 98);
  sun.addColorStop(0, "rgba(255, 220, 159, 0.95)");
  sun.addColorStop(0.12, "rgba(255, 186, 119, 0.76)");
  sun.addColorStop(1, "rgba(255, 149, 94, 0)");
  context.fillStyle = sun;
  context.beginPath();
  context.arc(949, 229, 98, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(949, 229, 34, 0, Math.PI * 2);
  context.fillStyle = "#ffd39a";
  context.fill();
  context.fillStyle = "rgba(238, 166, 112, 0.45)";
  context.fillRect(918, 224, 62, 3);
  context.fillRect(925, 237, 49, 2);

  for (let index = 0; index < 5; index += 1) {
    const drift = Math.sin(time * 0.00008 + index * 1.7) * 7;
    const x = 530 + index * 155 + drift;
    const y = 178 + (index % 3) * 18;
    context.fillStyle = "rgba(45, 50, 54, 0.14)";
    context.beginPath();
    context.ellipse(x, y, 66 + (index % 2) * 20, 8, -0.06, 0, Math.PI * 2);
    context.fill();
  }
}

function drawMountains() {
  polygon(
    [[0, 369], [93, 325], [169, 349], [262, 287], [325, 333], [425, 311],
      [525, 359], [650, 320], [747, 346], [830, 285], [928, 339], [1030, 306],
      [1120, 335], [1200, 294], [1280, 323], [1280, 492], [0, 492]],
    "#3d3436",
  );
  polygon(
    [[0, 391], [97, 355], [183, 378], [285, 333], [369, 367], [467, 342],
      [565, 388], [654, 359], [742, 385], [844, 336], [933, 375], [1030, 343],
      [1120, 378], [1200, 344], [1280, 366], [1280, 510], [0, 510]],
    "#51403d",
  );
  strokeLine([[85, 329], [114, 336], [169, 349], [262, 287], [292, 307]], "#9b6550", 2, 0.47);
  strokeLine([[785, 310], [830, 285], [857, 302], [928, 339]], "#bc7453", 2, 0.42);
  strokeLine([[1166, 310], [1200, 294], [1231, 307]], "#bc7453", 2, 0.38);

  const caldera = context.createRadialGradient(665, 447, 20, 665, 447, 440);
  caldera.addColorStop(0, "rgba(255, 112, 48, 0.30)");
  caldera.addColorStop(0.5, "rgba(228, 84, 39, 0.11)");
  caldera.addColorStop(1, "rgba(228, 84, 39, 0)");
  context.fillStyle = caldera;
  context.fillRect(240, 310, 850, 280);
}

function drawGround(time) {
  const ground = context.createLinearGradient(0, 378, 0, HEIGHT);
  ground.addColorStop(0, "#423334");
  ground.addColorStop(0.35, "#29282a");
  ground.addColorStop(1, "#171b1e");
  polygon([[0, 394], [118, 383], [250, 405], [410, 389], [578, 415], [730, 397],
    [866, 405], [1035, 381], [1170, 398], [1280, 374], [1280, 720], [0, 720]], ground);

  const lavaGlow = context.createRadialGradient(648, 517, 10, 648, 517, 335);
  lavaGlow.addColorStop(0, "rgba(240, 81, 36, 0.29)");
  lavaGlow.addColorStop(0.4, "rgba(197, 59, 34, 0.12)");
  lavaGlow.addColorStop(1, "rgba(197, 59, 34, 0)");
  context.fillStyle = lavaGlow;
  context.fillRect(280, 390, 740, 330);

  const fissurePulse = 0.72 + 0.16 * Math.sin(time * 0.0012);
  strokeLine([[194, 467], [229, 477], [247, 502], [271, 510]], "#ff7541", 2, fissurePulse);
  strokeLine([[1108, 415], [1089, 445], [1104, 465], [1078, 483], [1086, 501]], "#ff7541", 2, fissurePulse);
  strokeLine([[333, 580], [365, 592], [377, 618]], "#ec6339", 2, fissurePulse * 0.76);
  strokeLine([[904, 542], [929, 551], [941, 569], [963, 576]], "#fa7040", 2, fissurePulse * 0.72);
  strokeLine([[194, 467], [229, 477], [247, 502], [271, 510]], "#ff7840", 8, 0.11);
  strokeLine([[1108, 415], [1089, 445], [1104, 465], [1078, 483], [1086, 501]], "#ff7840", 8, 0.10);

  for (let index = 0; index < 100; index += 1) {
    const x = (index * 137 + 42) % WIDTH;
    const y = 418 + ((index * 71 + 18) % 280);
    const size = 1 + (index % 3);
    context.fillStyle = index % 4 === 0 ? "rgba(233, 138, 88, 0.24)" : "rgba(8, 12, 15, 0.24)";
    context.fillRect(x, y, size * 2.6, size);
  }

  polygon([[0, 636], [99, 611], [170, 625], [232, 596], [296, 636], [373, 650],
    [435, 720], [0, 720]], "#1a1e20");
  polygon([[1039, 720], [1096, 659], [1155, 635], [1197, 604], [1280, 619],
    [1280, 720]], "#191e20");
  strokeLine([[0, 636], [99, 611], [170, 625], [232, 596]], "#59403a", 2, 0.6);
  strokeLine([[1096, 659], [1155, 635], [1197, 604], [1280, 619]], "#58403a", 2, 0.5);
}

function drawCollector(x, y, scale, tilt, active = true) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);

  const mast = context.createLinearGradient(-3, -74, 6, 0);
  mast.addColorStop(0, "#a9a39a");
  mast.addColorStop(0.45, "#55575a");
  mast.addColorStop(1, "#24292c");
  polygon([[-4, -2], [-2, -61], [3, -70], [7, -1]], mast);
  polygon([[-17, 0], [17, 0], [25, 8], [-25, 8]], "#343538");
  strokeLine([[-23, 6], [0, 1], [23, 6]], "#858075", 1, 0.7);
  strokeLine([[-2, -58], [-24, -34], [16, -8]], "#77736f", 2, 0.8);
  strokeLine([[3, -60], [26, -35], [-14, -8]], "#625e5a", 2, 0.8);

  context.translate(0, -65);
  context.rotate(tilt);
  const panel = context.createLinearGradient(-42, -17, 42, 18);
  if (active) {
    panel.addColorStop(0, "#a3c2c3");
    panel.addColorStop(0.3, "#628b99");
    panel.addColorStop(0.72, "#34576b");
    panel.addColorStop(1, "#182e3e");
  } else {
    panel.addColorStop(0, "#5e6665");
    panel.addColorStop(1, "#262a2b");
  }
  polygon([[-43, -14], [36, -19], [45, 9], [-33, 17]], panel);
  strokeLine([[-43, -14], [36, -19], [45, 9], [-33, 17], [-43, -14]], "#c0d0c8", 1.2, active ? 0.8 : 0.25);
  strokeLine([[-16, -16], [-7, 15]], "#b7c5bf", 0.8, 0.46);
  strokeLine([[11, -18], [20, 12]], "#b7c5bf", 0.8, 0.42);
  strokeLine([[-40, -1], [42, -5]], "#b7c5bf", 0.8, 0.4);
  polygon([[-8, -17], [4, -18], [12, 13], [0, 14]], "rgba(255, 244, 221, 0.19)");
  context.restore();
}

function drawReceiver(time) {
  const pulse = 0.7 + 0.25 * Math.sin(time * 0.002);
  const glow = context.createRadialGradient(862, 356, 4, 862, 356, 75);
  glow.addColorStop(0, `rgba(255, 181, 98, ${0.32 * pulse})`);
  glow.addColorStop(1, "rgba(255, 130, 65, 0)");
  context.fillStyle = glow;
  context.fillRect(780, 270, 170, 170);

  polygon([[845, 397], [874, 397], [887, 423], [832, 423]], "#303438");
  polygon([[851, 394], [858, 314], [864, 314], [871, 394]], "#858178");
  strokeLine([[860, 377], [814, 345]], "#716c65", 3, 0.9);
  strokeLine([[864, 377], [911, 345]], "#716c65", 3, 0.9);
  polygon([[834, 334], [861, 319], [890, 334], [861, 347]], "#a6a197");
  polygon([[840, 333], [861, 326], [883, 334], [861, 341]], `rgba(255, 184, 111, ${pulse})`);
  strokeLine([[861, 340], [861, 360]], "#ffc180", 2, pulse);
}

function drawLightPaths(time) {
  const shimmer = 0.45 + Math.sin(time * 0.0015) * 0.08;
  const beams = [
    [[556, 397], [770, 353], [856, 337]],
    [[686, 382], [792, 351], [856, 337]],
    [[1010, 395], [922, 354], [866, 337]],
    [[445, 418], [727, 372], [856, 341]],
  ];
  for (const beam of beams) {
    strokeLine(beam, "#ffd38d", 8, 0.045);
    strokeLine(beam, "#ffe2ae", 1, shimmer);
  }
}

function drawDistantCollectors(time) {
  drawCollector(388, 407, 0.46, Math.sin(time * 0.00065) * 0.035, true);
  drawCollector(521, 391, 0.52, 0.06 + Math.sin(time * 0.0007 + 1) * 0.035, true);
  drawCollector(694, 385, 0.5, -0.08 + Math.sin(time * 0.00062 + 2) * 0.03, true);
  drawCollector(1012, 401, 0.48, 0.12 + Math.sin(time * 0.00075 + 4) * 0.04, true);
  drawCollector(1101, 417, 0.4, -0.06 + Math.sin(time * 0.0008 + 5) * 0.025, false);
}

function drawNearCollectors(time) {
  drawCollector(580, 501, 0.83, -0.08 + Math.sin(time * 0.00065 + 1) * 0.035, true);
  drawCollector(754, 480, 0.72, 0.07 + Math.sin(time * 0.00075 + 3) * 0.04, true);
  drawCollector(1010, 504, 0.76, -0.1 + Math.sin(time * 0.0007 + 2) * 0.03, true);
  drawCollector(347, 507, 0.66, 0.13 + Math.sin(time * 0.0006 + 4) * 0.03, false);
}

function drawLandscape(time) {
  drawSky(time);
  drawMountains();
  drawGround(time);
  drawLightPaths(time);
  drawReceiver(time);
  drawDistantCollectors(time);
  drawNearCollectors(time);

  const vignette = context.createRadialGradient(650, 365, 180, 650, 365, 790);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(5, 9, 12, 0.44)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function render(time) {
  context.clearRect(0, 0, WIDTH, HEIGHT);
  drawLandscape(reducedMotion.matches ? 0 : time);
  if (!reducedMotion.matches) {
    window.requestAnimationFrame(render);
  }
}

window.requestAnimationFrame(render);

reducedMotion.addEventListener("change", () => {
  window.requestAnimationFrame(render);
});
