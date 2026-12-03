export const plant = Object.freeze({
  capacityMl: 24_000,
  initialAMl: 4_000,
  initialBMl: 2_000,
  targetMl: 8_000,
  cutoffMl: 16_000,
  pumpMl: 3_000,
  pipeMl: 1_250,
  drainMl: 750,
  samplePeriod: 2,
  sensorDelay: 1,
  pumpDelay: 2,
  seconds: 40,
  faultAt: 8,
});

export function simulate({ seconds = plant.seconds, faultAt = plant.faultAt } = {}) {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 3600) {
    throw new RangeError("Simulation length must be a whole second from 0 to 3600.");
  }
  if (faultAt !== null && (!Number.isInteger(faultAt) || faultAt < 0 || faultAt > seconds)) {
    throw new RangeError("The fault must occur at a whole second within the simulation.");
  }

  const frames = [];
  const events = [];
  let tankAMl = plant.initialAMl;
  let tankBMl = plant.initialBMl;
  let inletMl = 0;
  let outletMl = 0;
  let spillMl = 0;
  let transferMl = 0;
  let sensorMl = null;
  let queuedReading = null;
  let demand = false;
  let pumpCommand = false;
  let queuedActuation = null;
  let pumpOn = false;
  let cutoff = false;

  for (let tick = 0; tick <= seconds; tick += 1) {
    if (tick === faultAt) events.push({ tick, kind: "fault" });
    if (queuedReading?.due === tick) {
      sensorMl = queuedReading.value;
      events.push({ tick, kind: "reading", ml: sensorMl, sampledAt: tick - plant.sensorDelay });
      queuedReading = null;
      const nextDemand = sensorMl < plant.targetMl;
      if (nextDemand !== demand) {
        demand = nextDemand;
        events.push({ tick, kind: "demand", on: demand });
      }
    }
    if (tick % plant.samplePeriod === 0) {
      const stuck = faultAt !== null && tick >= faultAt;
      queuedReading = { due: tick + plant.sensorDelay, value: stuck ? 0 : tankAMl };
    }
    if (!cutoff && tankAMl >= plant.cutoffMl) {
      cutoff = true;
      events.push({ tick, kind: "cutoff", ml: tankAMl });
    }
    const nextCommand = demand && !cutoff;
    if (nextCommand !== pumpCommand) {
      pumpCommand = nextCommand;
      queuedActuation = { due: tick + plant.pumpDelay, on: pumpCommand };
      events.push({ tick, kind: "command", on: pumpCommand });
    }
    // A new command at the due tick supersedes that pending actuation.
    if (queuedActuation?.due === tick) {
      if (pumpOn !== queuedActuation.on) {
        pumpOn = queuedActuation.on;
        events.push({ tick, kind: "actuation", on: pumpOn });
      }
      queuedActuation = null;
    }

    frames.push({ tick, tankAMl, tankBMl, sensorMl, demand, pumpCommand, pumpOn, cutoff,
      inletMl, transferMl, outletMl, spillMl });
    if (tick === seconds) break;

    // Use integer millilitres and book physical changes for the next boundary.
    const inflow = pumpOn ? plant.pumpMl : 0;
    const transfer = Math.min(plant.pipeMl, Math.max(0, Math.floor((tankAMl - tankBMl) / 2)));
    const outflow = Math.min(plant.drainMl, tankBMl);
    tankAMl += inflow - transfer;
    tankBMl += transfer - outflow;
    const spillA = Math.max(0, tankAMl - plant.capacityMl);
    const spillB = Math.max(0, tankBMl - plant.capacityMl);
    tankAMl -= spillA;
    tankBMl -= spillB;
    inletMl += inflow;
    transferMl += transfer;
    outletMl += outflow;
    spillMl += spillA + spillB;
  }

  return { frames, events };
}
