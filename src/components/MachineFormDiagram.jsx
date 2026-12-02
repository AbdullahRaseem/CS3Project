import { useEffect, useRef } from "react";

const width = 288;
const height = 238;
const athlete = "#bcecff";
const active = "#fde1a4";
const frame = "#7483a6";
const moving = "#98b8eb";
const ground = "#435f7d";

function segment(ctx, points, color, weight = 6) {
  if (!points.length) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function disc(ctx, [x, y], radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function pad(ctx, from, to, color = frame) {
  segment(ctx, [from, to], color, 11);
}

function figure(ctx, { head, neck, torso, supportArm, supportLeg, arm, leg, activeArm = false, activeLeg = true }) {
  segment(ctx, supportLeg ?? [], athlete + "66", 8);
  segment(ctx, supportArm ?? [], athlete + "66", 7);
  segment(ctx, [head, neck], athlete, 6);
  segment(ctx, torso, athlete, 15);
  segment(ctx, arm ?? [], activeArm ? active : athlete, 7);
  segment(ctx, leg ?? [], activeLeg ? active : athlete, 8);
  disc(ctx, head, 10, athlete);
}

function arrow(ctx, from, to) {
  segment(ctx, [from, to], active, 2);
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const wings = [-0.55, 0.55].map((offset) => [
    to[0] - 7 * Math.cos(angle + offset),
    to[1] - 7 * Math.sin(angle + offset),
  ]);
  segment(ctx, [wings[0], to, wings[1]], active, 2);
}

function squat(ctx, end, usesBelt) {
  const pelvis = end ? [135, 165] : [168, 130];
  const shoulder = end ? [158, 110] : [176, 73];
  const knee = end ? [179, 173] : [174, 172];
  const foot = [[174, 210], [198, 213]];
  const grip = usesBelt ? [220, 115] : end ? [180, 106] : [197, 71];

  if (usesBelt) {
    segment(ctx, [[75, 220], [75, 155]], frame);
    segment(ctx, [[235, 219], [235, 115], grip], frame);
    segment(ctx, [[75, 181], [pelvis[0], end ? 202 : 186]], moving);
    segment(ctx, [pelvis, [pelvis[0], end ? 202 : 186]], moving, 2);
    disc(ctx, [75, 181], 8, frame);
  } else {
    const pivot = [64, 36];
    const backPad = end ? [[143, 105], [120, 159]] : [[161, 71], [153, 125]];
    segment(ctx, [[54, 217], pivot, [38, 217]], frame);
    segment(ctx, [pivot, backPad[0], grip], moving);
    pad(ctx, backPad[0], backPad[1]);
    pad(ctx, backPad[0], [shoulder[0] + 3, shoulder[1] - 9], moving);
    disc(ctx, pivot, 8, frame);
  }

  segment(ctx, [[98, 220], [221, 220]], frame, 8);
  figure(ctx, {
    head: [shoulder[0] + 6, shoulder[1] - 21], neck: shoulder, torso: [shoulder, pelvis],
    supportLeg: [[pelvis[0] - 4, pelvis[1] - 2], [knee[0] - 7, knee[1]], [166, 210], [190, 213]],
    arm: [shoulder, end ? [184, 132] : [188, 107], grip], leg: [pelvis, knee, ...foot],
  });
  if (usesBelt) segment(ctx, [[pelvis[0] - 8, pelvis[1] - 4], [pelvis[0] + 8, pelvis[1] + 4]], moving, 5);
  if (end) arrow(ctx, [111, 131], [111, 162]);
}

function chestPress(ctx, end) {
  const grip = end ? [214, 105] : [161, 109];
  const machinePivot = [231, 33];
  segment(ctx, [[81, 219], [81, 142], [109, 142]], frame);
  segment(ctx, [[245, 219], [245, 33], machinePivot], frame);
  segment(ctx, [machinePivot, [grip[0] + 17, 78], grip], moving);
  disc(ctx, machinePivot, 8, frame);
  pad(ctx, [102, 146], [112, 82]);
  pad(ctx, [106, 151], [163, 151]);
  figure(ctx, {
    head: [131, 75], neck: [125, 96], torso: [[126, 96], [116, 138]],
    supportArm: [[126, 93], end ? [163, 108] : [127, 130], [grip[0] - 4, grip[1] - 6]],
    supportLeg: [[116, 137], [172, 147], [185, 209], [207, 214]],
    leg: [[116, 139], [166, 149], [177, 210], [201, 214]],
    arm: [[126, 97], end ? [171, 112] : [125, 135], grip],
    activeArm: true, activeLeg: false,
  });
  if (end) arrow(ctx, [181, 72], [210, 72]);
}

function legExtension(ctx, end) {
  const knee = [165, 144];
  const ankle = end ? [220, 148] : [170, 200];
  const roller = end ? [211, 140] : [180, 191];
  segment(ctx, [[71, 219], [71, 149], [114, 149]], frame);
  segment(ctx, [[185, 219], [185, 144], knee], frame);
  segment(ctx, [knee, roller], moving);
  pad(ctx, [96, 141], [73, 87]);
  pad(ctx, [106, 151], [159, 151]);
  figure(ctx, {
    head: [89, 71], neck: [96, 94], torso: [[96, 94], [112, 137]],
    arm: [[97, 94], [101, 125], [127, 141]],
    supportLeg: [[110, 135], [160, 141], [ankle[0] - 3, ankle[1] - 4]],
    leg: [[112, 138], knee, ankle, end ? [226, 131] : [186, 205]],
  });
  disc(ctx, knee, 5, moving);
  disc(ctx, roller, 7, moving);
  if (end) arrow(ctx, [217, 186], [217, 161]);
}

function calfRaise(ctx, end) {
  const ball = [216, 198];
  const heel = end ? [191, 184] : [189, 205];
  const knee = end ? [178, 129] : [177, 151];
  segment(ctx, [[63, 220], [63, 157], [119, 157]], frame);
  segment(ctx, [[238, 220], [238, 82], [225, 82]], frame);
  segment(ctx, [[237, 95], [knee[0], knee[1] - 14]], moving);
  disc(ctx, [237, 95], 7, frame);
  pad(ctx, [94, 151], [149, 151]);
  pad(ctx, [203, 205], [232, 205]);
  figure(ctx, {
    head: [111, 70], neck: [109, 91], torso: [[109, 91], [111, 138]],
    arm: [[117, 95], [126, 121], [150, 132]],
    supportLeg: [[107, 136], [149, 150], [154, 213], [177, 216]],
    leg: [[113, 136], knee, heel, ball],
  });
  pad(ctx, [knee[0] - 12, knee[1] - 11], [knee[0] + 8, knee[1] - 11], moving);
  if (end) arrow(ctx, [176, 205], [176, 180]);
}

function legCurl(ctx, end) {
  const hip = [154, 124];
  const knee = [156, 165];
  const heel = end ? [188, 129] : [201, 179];
  segment(ctx, [[68, 218], [68, 119], [90, 107]], frame);
  segment(ctx, [[142, 218], [142, 169], knee], frame);
  segment(ctx, [knee, [heel[0] - 4, heel[1] - 5]], moving);
  pad(ctx, [94, 100], [128, 122]);
  pad(ctx, [111, 170], [143, 170]);
  pad(ctx, [104, 206], [151, 206]);
  segment(ctx, [[68, 108], [51, 101]], moving, 4);
  figure(ctx, {
    head: [90, 75], neck: [105, 91], torso: [[105, 91], hip],
    arm: [[105, 91], [81, 123], [54, 101]],
    supportLeg: [[145, 122], [124, 164], [123, 199], [106, 204]],
    leg: [hip, knee, heel, end ? [205, 130] : [209, 193]],
  });
  disc(ctx, knee, 6, moving);
  disc(ctx, [heel[0] - 4, heel[1] - 5], 7, moving);
  if (end) arrow(ctx, [217, 163], [211, 133]);
}

function hipMachine(ctx, end, inward) {
  const open = inward ? !end : end;
  const pelvis = [130, 132];
  const knee = open ? [170, 162] : [141, 175];
  const ankle = open ? [201, 193] : [142, 212];
  const contact = open ? [158, 153] : [137, 158];
  const padPoint = [contact[0] + (inward ? -8 : 8), contact[1]];
  segment(ctx, [[61, 219], [61, 85], [93, 85]], frame);
  segment(ctx, [[226, 220], [226, 123]], frame);
  segment(ctx, [[226, 123], padPoint], moving);
  disc(ctx, [226, 123], 9, frame);
  pad(ctx, [81, 219], [167, 219]);
  figure(ctx, {
    head: [129, 64], neck: [129, 86], torso: [[129, 89], pelvis],
    arm: [[119, 91], [102, 114], [91, 85]],
    supportArm: [[130, 91], [104, 108], [82, 85]],
    supportLeg: [[120, 131], [113, 175], [113, 213], [95, 215]],
    leg: [pelvis, knee, ankle, [ankle[0] + 16, ankle[1] + 2]],
  });
  disc(ctx, padPoint, 7, moving);
  if (end) arrow(ctx, inward ? [204, 211] : [165, 214], inward ? [158, 211] : [199, 198]);
}

const diagrams = new Map([
  ["gymfit-machine-pendulum-squat", (ctx, end) => squat(ctx, end, false)],
  ["gymfit-machine-belt-squat", (ctx, end) => squat(ctx, end, true)],
  ["gymfit-machine-iso-lateral-chest-press", chestPress],
  ["gymfit-machine-iso-lateral-leg-extension", legExtension],
  ["gymfit-machine-single-leg-seated-calf", calfRaise],
  ["gymfit-machine-kneeling-leg-curl", legCurl],
  ["gymfit-machine-standing-hip-abduction", (ctx, end) => hipMachine(ctx, end, false)],
  ["gymfit-machine-standing-hip-adduction", (ctx, end) => hipMachine(ctx, end, true)],
]);

// The visual viewer uses this registry to offer the same positions for local diagrams.
// eslint-disable-next-line react-refresh/only-export-components
export const illustratedMachineIds = new Set(diagrams.keys());

export default function MachineFormDiagram({ exerciseId, end, label }) {
  const canvas = useRef(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    const draw = diagrams.get(exerciseId);
    if (!ctx || !draw) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#101f35");
    background.addColorStop(1, "#172e49");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    segment(ctx, [[24, 223], [264, 223]], ground, 2);
    draw(ctx, end);
  }, [exerciseId, end]);

  return <canvas ref={canvas} width={width * 2} height={height * 2} role="img" aria-label={label}>{label}</canvas>;
}
