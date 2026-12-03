import assert from "node:assert/strict";
import { test } from "node:test";
import { plant, simulate } from "./engine.mjs";

test("replay produces the same frames and ordered events, even after an intervening run", () => {
  const first = simulate();
  simulate({ faultAt: 13 });
  assert.deepEqual(simulate(), first);
  // A begins with 4 L and moves 1 L into B while B drains 0.75 L.
  const { tankAMl, tankBMl, inletMl, transferMl, outletMl } = first.frames[1];
  assert.deepEqual({ tankAMl, tankBMl, inletMl, transferMl, outletMl }, {
    tankAMl: 3000, tankBMl: 2250, inletMl: 0, transferMl: 1000, outletMl: 750,
  });
  assert.deepEqual(first.events.slice(0, 4), [
    { tick: 1, kind: "reading", ml: 4000, sampledAt: 0 },
    { tick: 1, kind: "demand", on: true },
    { tick: 1, kind: "command", on: true },
    { tick: 3, kind: "reading", ml: 2625, sampledAt: 2 },
  ]);
});

test("the cutoff overrides a stuck reading and the pump stops after its actuation delay", () => {
  const { frames, events } = simulate();
  assert.deepEqual(events.find((event) => event.kind === "fault"), { tick: 8, kind: "fault" });
  assert.deepEqual(events.filter((event) => event.tick === 11), [
    { tick: 11, kind: "reading", ml: 0, sampledAt: 10 },
    { tick: 11, kind: "cutoff", ml: 17125 },
    { tick: 11, kind: "command", on: false },
  ]);
  assert.equal(frames[11].demand, true);
  assert.equal(frames[11].pumpCommand, false);
  assert.equal(frames[12].pumpOn, true);
  assert.equal(frames[13].pumpOn, false);
  assert.deepEqual(events.findLast((event) => event.kind === "actuation"),
    { tick: 13, kind: "actuation", on: false });
  assert.ok(frames.slice(13).every((frame) => frame.cutoff && !frame.pumpOn));
  assert.ok(!simulate({ faultAt: null }).events.some((event) => event.kind === "cutoff"));
  assert.equal(simulate({ faultAt: 13 }).events.find((event) => event.kind === "cutoff").tick, 23);
});

test("every millilitre of water balances at each tick across five fault timings", () => {
  for (const faultAt of [null, 0, 8, 13, 40]) {
    const { frames } = simulate({ faultAt });
    for (const frame of frames) {
      assert.equal(frame.tankAMl + frame.tankBMl,
        plant.initialAMl + plant.initialBMl + frame.inletMl - frame.outletMl - frame.spillMl);
      assert.equal(frame.tankBMl, plant.initialBMl + frame.transferMl - frame.outletMl);
      assert.ok(frame.tankAMl >= 0 && frame.tankAMl <= plant.capacityMl);
      assert.ok(frame.tankBMl >= 0 && frame.tankBMl <= plant.capacityMl);
    }
  }
});
