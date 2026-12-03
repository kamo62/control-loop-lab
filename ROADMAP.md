# Roadmap

Control Loop Lab is an offline simulator for learning and debugging process control. A scenario describes a plant, a controller and a set of faults. The engine advances virtual time and produces one trace that the browser can inspect, replay and compare.

## First release

One synthetic process has two connected tanks, a pump and an independent high-level cutoff. You can change when the level sensor sticks low, replay the scenario and see the water levels and the order of the sensor, controller and pump events. The included tests check replay, the cutoff and water conservation.

## First work sessions

| Session | Planned work | Check |
| --- | --- | --- |
| 1 · 3–4 hours | Write expected traces for normal operation, a stuck-low sensor, a delayed reading, and two events at one tick. Document how the engine orders simultaneous events. | Compare each actual trace with its expected event times and volumes. |
| 2 · 4–6 hours | Add fault bursts and run, pause, seek and fork from saved simulation checkpoints. Preserve pending commands and sensor readings when restoring a checkpoint. | A run resumed halfway matches an uninterrupted run. Editing one fault after the checkpoint changes only the suffix. |
| 3 · 3–5 hours | Compare two runs and show the first divergent event. Export a scenario, its settings and its trace so another person can reproduce the run. | Open the same scenario on a second machine and compare the ordered discrete trace. Report tolerances separately for any continuous numerical model. |

The first sessions use original synthetic fixtures and one two-tank plant. The sim clock is independent of browser playback speed.

## Reusable engine

- Define a versioned format for assembling tanks, pumps, valves, sensors and controllers. Validate connections and units before running a scenario, and identify unsupported feedback graphs when loading one.
- Add switchable controller models, including PID and actuator limits. Compare a simple plant response with a closed-form or independently calculated reference. Check numerical convergence as the integration step shrinks.
- Support concurrent faults and recovery, including a jammed actuator, calibration drift, missing measurements and conflicting signals. Record when the physical state and the last reported measurement disagree.
- Add long-run benchmarks for event ordering, trace memory, seek time and checkpoint reloads at increasing plant sizes. Publish the input fixtures and measurement conditions with each result.
- Add a scenario editor and a small gallery of versioned reference scenarios once the engine checks are stable.

The simulator uses made-up process values and runs offline. It has no connection to real equipment.
