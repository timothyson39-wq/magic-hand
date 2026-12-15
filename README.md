# Magic Hand

Magic Hand is a planned low-poly, first-person fantasy arena survival game for desktop browsers. Move and aim with keyboard and mouse, then use your webcam to prepare runes or cast instant spells. Survive endless waves of human enemies, collect their coins and improve your personal best.

**Stage:** Prototype. The local Gesture Lab and first-person Training Arena are available for testing.

## Planned controls

| Input | Action |
| --- | --- |
| WASD and mouse | Move and aim |
| Shift and Space | Sprint and jump |
| Open palm → fist | Cast Barrier instantly |
| Fist → open palm | Cast Arcane Burst instantly |
| Fist → extend index finger | Start drawing a rune for storage |
| Number keys 1–5 and left-click | Select and release a stored spell |

The game runs in real time. The camera is intended for local gesture processing with no recording or uploads. The rune finish gesture, casting hand and camera fallback behavior are open. See [SPEC.md](SPEC.md).

## Setup and running

### Run the Training Arena

From the repository root, run `node lab/serve.mjs` and open [the local arena](http://127.0.0.1:4173/arena/) in a desktop browser with WebGL. The browser downloads the pinned Babylon.js runtime. Select **Enter arena**, use **WASD** to move, and look with the mouse. If the browser blocks mouse capture, the arena uses click-and-drag look. Press **Esc** to return to the entry screen. Run `node --test arena/movement.test.mjs` to check movement, wall limits, and mouse look.

The Swordsman walks toward you, raises its sword, and swings after a 0.8-second wind-up. Use WASD to move out of reach or choose **Enable webcam** before entering to use Barrier. Show an open palm until **Barrier ready** appears, then close your fist as the sword goes up. A Barrier lasts one second and absorbs one hit. An unblocked hit costs 25 health. At zero health, select **Restart arena** to try again.

To fight back, draw the L-shaped **Fireball** rune as in the Gesture Lab. When the slot reads **Fireball stored**, aim the reticle and left-click. One hit defeats the Swordsman in this encounter. A miss still uses the stored spell, so draw another L to reload.

After a hit defeats the Swordsman, walk over its coin to add one point. You have unlimited time to prepare another rune. Press **N** to start the next wave. Each wave uses one Swordsman at this stage. Health, any stored Fireball, and uncollected coins carry over. At zero health, the entry screen shows the final score and wave.

### Run the local Gesture Lab

From the repository root, run `node lab/serve.mjs` and open [the local lab](http://127.0.0.1:4173/). Use a desktop browser with a webcam and an internet connection for the MediaPipe runtime and model. Select **Start camera** and allow access. Show an open palm until **Barrier ready** appears, then make a fist. The count should increase once. Try holding the fist, moving normally, and moving your hand out of frame before returning with a fist. Those actions should leave the count unchanged. **Stop camera** releases the webcam.

The lab is an early prototype. Its pose thresholds are starting values for testing on a real webcam. See [TESTING.md](TESTING.md) for the planned experiment.

To try the Fireball rune, hold a fist briefly, extend your index finger, then hold the fingertip still until **Drawing Fireball rune** appears. Draw an **L** down then right as seen in the mirrored preview, with your finger angled away from the lens. Close your fist briefly to store it. The Barrier count should stay the same. **Cast stored Fireball** uses the one prototype slot.

### Planned game setup

- **Planned prerequisites.** A desktop browser, webcam, keyboard and mouse. Local development is expected to use Git, Node.js/npm and Python. Blender is optional for asset work. Docker is part of the proposed reproducible setup.
- **Full game setup.** Dependency manifests, database initialization and production hosting are pending.
- **Camera access.** Use a secure context such as localhost for local development or HTTPS when hosted, and grant browser camera permission. [MDN camera API](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## Review the plan

| Document | What's inside |
| --- | --- |
| [SPEC.md](SPEC.md) | Gameplay, spells, controls, five user stories and unresolved decisions |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Technology choices, component boundaries, local camera pipeline and persistence |
| [AGENTS.md](AGENTS.md) | Draft working instructions for Codex |
| [ROADMAP.md](ROADMAP.md) | Development milestones, Dream / Promise / Experiment and Review 1 readiness |
| [TESTING.md](TESTING.md) | Gesture experiment, primary sources, planned acceptance checks and evidence |

Review 1 still needs the published research and plan, working Career Research cross-links, reviewer access, a project record, peer feedback and follow-up evidence, and a private Canvas reflection. Exact submission requirements remain unverified. [Creative Project Review 1 in Canvas](https://njit.instructure.com/courses/70712/assignments/769198)
