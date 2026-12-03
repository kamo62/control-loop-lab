import { plant, simulate } from "/engine.mjs";

const byId = (id) => document.getElementById(id);
const seek = byId("seek");
const fault = byId("fault");
const play = byId("play");
const step = byId("step");
const levels = byId("levels");
const marbles = byId("marbles");
const theme = getComputedStyle(document.documentElement);
const color = (name) => theme.getPropertyValue(`--${name}`).trim();
const lanes = [
  ["fault", "Fault", "yellow"],
  ["reading", "Reading", "blue"],
  ["demand", "Demand", "mint"],
  ["cutoff", "Cutoff", "yellow"],
  ["command", "Command", "mint"],
  ["actuation", "Pump", "blue"],
];
const laneByKind = new Map(lanes.map(([kind, label, paint], index) => [kind, { label, paint, index }]));
const displayLitres = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });
const litres = (ml) => `${displayLitres.format(ml / 1000)} L`;
const power = (on) => on ? "On" : "Off";

let run;
let tick = 0;
let timer;
seek.max = fault.max = String(plant.seconds);
fault.value = String(plant.faultAt);
byId("tank-a").max = byId("tank-b").max = plant.capacityMl / 1000;

function useCanvas(canvas, left) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.font = `11px ${color("mono")}`;
  ctx.textBaseline = "middle";
  const right = Math.max(left, width - 12);
  const x = (s) => left + (right - left) * s / plant.seconds;
  return { ctx, x, height, left, right };
}

function line(ctx, x1, y1, x2, y2, paint, width = 1) {
  ctx.strokeStyle = color(paint);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, value, x, y, align = "left") {
  ctx.fillStyle = color("muted");
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function secondsAxis({ ctx, x, height }) {
  for (let second = 0; second <= plant.seconds; second += 10) {
    const align = second === 0 ? "left" : second === plant.seconds ? "right" : "center";
    text(ctx, `${second}s`, x(second), height - 10, align);
  }
  line(ctx, x(tick), 8, x(tick), height - 24, "muted");
}

function drawLevels() {
  const chart = useCanvas(levels, 72);
  const { ctx, x, height, left, right } = chart;
  const y = (ml) => height - 24 - ml / plant.capacityMl * (height - 38);
  for (const ml of [0, 8000, plant.cutoffMl, plant.capacityMl]) {
    const limit = ml === plant.cutoffMl;
    ctx.setLineDash(limit ? [5, 4] : []);
    line(ctx, left, y(ml), right, y(ml), limit ? "yellow" : "line");
    text(ctx, litres(ml), left - 9, y(ml), "right");
  }
  ctx.setLineDash([]);
  for (const [key, paint] of [["tankAMl", "mint"], ["tankBMl", "blue"]]) {
    for (const [end, opacity] of [[plant.seconds, .30], [tick, 1]]) {
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = color(paint);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x(0), y(run.frames[0][key]));
      for (let i = 1; i <= end; i += 1) ctx.lineTo(x(i), y(run.frames[i][key]));
      ctx.stroke();
    }
  }
  secondsAxis(chart);
}

function drawMarbles() {
  const chart = useCanvas(marbles, 72);
  const { ctx, x, height, left, right } = chart;
  const y = (index) => 14 + (height - 50) * index / (lanes.length - 1);
  lanes.forEach(([, label], i) => {
    line(ctx, left, y(i), right, y(i), "line");
    text(ctx, label, left - 9, y(i), "right");
  });
  secondsAxis(chart);
  for (const event of run.events) {
    const { paint, index } = laneByKind.get(event.kind);
    ctx.globalAlpha = event.tick <= tick ? 1 : .35;
    ctx.fillStyle = ctx.strokeStyle = color(paint);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x(event.tick), y(index), event.tick === tick ? 5 : 3.5, 0, Math.PI * 2);
    // A hollow marble marks an off transition.
    if (event.on === false) ctx.stroke();
    else ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function draw() {
  const frame = run.frames[tick];
  const balance = plant.initialAMl + plant.initialBMl + frame.inletMl - frame.outletMl -
    frame.spillMl - frame.tankAMl - frame.tankBMl;
  const values = {
    time: `${tick} s`,
    "litres-a": litres(frame.tankAMl),
    "litres-b": litres(frame.tankBMl),
    reading: frame.sensorMl === null ? "Waiting" : litres(frame.sensorMl),
    command: power(frame.pumpCommand),
    pump: power(frame.pumpOn),
    cutoff: frame.cutoff ? "Tripped" : "Ready",
    inlet: litres(frame.inletMl),
    transfer: litres(frame.transferMl),
    outlet: litres(frame.outletMl),
    spill: litres(frame.spillMl),
    difference: litres(balance),
  };
  for (const [id, value] of Object.entries(values)) byId(id).textContent = value;
  byId("tank-a").value = frame.tankAMl / 1000;
  byId("tank-b").value = frame.tankBMl / 1000;
  byId("cutoff").dataset.tripped = String(frame.cutoff);
  seek.value = String(tick);
  seek.setAttribute("aria-valuetext", `${tick} seconds`);
  step.disabled = tick === plant.seconds;
  byId("rewind").disabled = tick === 0 && !timer;
  play.textContent = timer ? "Pause" : tick === plant.seconds ? "Replay" : "Play";
  drawLevels();
  drawMarbles();
}

function pause() {
  clearInterval(timer);
  timer = undefined;
}

function startRun(faultAt) {
  pause();
  tick = 0;
  run = simulate({ faultAt });
  const cutoff = run.events.find((event) => event.kind === "cutoff");
  byId("replay-summary").textContent = cutoff
    ? `The high-level switch trips at ${cutoff.tick} s.`
    : "The high-level switch stays ready for this run.";

  const rows = run.events.map((event) => {
    const row = document.createElement("tr");
    const detail = {
      fault: "Level sensor stuck at 0 L",
      reading: event.kind === "reading" ? `${litres(event.ml)} · sampled at ${event.sampledAt} s` : "",
      demand: power(event.on),
      cutoff: event.kind === "cutoff" ? `Actual level ${litres(event.ml)}` : "",
      command: power(event.on),
      actuation: power(event.on),
    };
    for (const value of [`${event.tick} s`, laneByKind.get(event.kind).label, detail[event.kind]]) {
      row.insertCell().textContent = value;
    }
    return row;
  });
  byId("events").replaceChildren(...rows);
  draw();
}

play.addEventListener("click", () => {
  if (timer) pause();
  else {
    if (tick === plant.seconds) tick = 0;
    timer = setInterval(() => {
      tick += 1;
      if (tick === plant.seconds) pause();
      draw();
    }, 250);
  }
  draw();
});
step.addEventListener("click", () => {
  pause();
  tick = Math.min(plant.seconds, tick + 1);
  draw();
});
byId("rewind").addEventListener("click", () => {
  pause();
  tick = 0;
  draw();
});
seek.addEventListener("input", () => {
  pause();
  tick = seek.valueAsNumber;
  draw();
});
byId("fault-form").addEventListener("submit", (event) => {
  event.preventDefault();
  startRun(fault.valueAsNumber);
});
startRun(plant.faultAt);
new ResizeObserver(draw).observe(levels);
