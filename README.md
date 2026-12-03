# Control Loop Lab

Control Loop Lab is a browser-based simulator for seeing how a process responds when sensors, controllers and actuators disagree or react late. It runs locally with a synthetic two-tank plant.

## Run locally

Use Node.js 22 or later and npm. The project has no package dependencies to install.

~~~sh
npm start
~~~

Open http://127.0.0.1:4173. Play the simulation and watch the level in each tank. The event lanes show the faulty measurement, the controller response, the independent cutoff and the pump's delayed physical response. Pause, step or scrub back, then change the fault time and repeat the run.

## Verify

~~~sh
npm test
~~~

The engine uses one-second virtual ticks and integer millilitres. The browser displays the engine's output, so playback speed does not affect the simulated results. A scenario accounts for the water in both tanks, inflow, outflow and overflow.

Read the [roadmap](ROADMAP.md) for the work on scenario editing, trace comparison and reusable controller and plant models.

The source is available under the [MIT licence](LICENSE).
