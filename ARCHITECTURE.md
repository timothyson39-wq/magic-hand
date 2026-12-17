# Magic Hand — Technical architecture

**Status:** Proposed architecture for a pre-production project. The planning chat selected the stack below as the baseline. Module interfaces, package versions, deployment and performance are open.

## Current prototype boundaries

The browser simulation keeps movement, enemy transitions, spells and wave rules separate from rendering. The field module batches static geometry by material. Its trees and hills sit outside the collision rectangle. The sound module synthesizes optional cues from combat transitions. It starts disabled and uses no microphone. The lab and arena share the same geometric stroke recognizer and camera lifecycle. The template matcher below remains a planning alternative.

Both local servers use explicit lists of client assets. Add new browser modules to both lists and restart the servers after changing those lists. The Flask tests traverse local imports and check their content types. Test fixtures and private files remain outside the public routes.

## Stack and rationale

| Layer | Planning baseline | Why it fits |
| --- | --- | --- |
| Game client | JavaScript, Babylon.js, HTML and CSS | Babylon.js supplies browser-native 3D and first-person camera support. HTML and CSS suit the HUD, menus, dashboard and account screens. |
| Hand input | MediaPipe Hand Landmarker | Extracts landmarks and handedness from webcam frames. The game can derive poses and fingertip paths from that data. |
| Rune matching | $1 Unistroke Recognizer | A template matcher gives the lab a simple way to compare two-dimensional, single-stroke paths. |
| Web application | Python, Flask and SQLite | Flask handles account and run requests. SQLite persists accounts and private run history. Flask-Login is a candidate for session handling. |
| Tools | Node.js/npm, Blender, pytest, Playwright, Docker, GitHub Actions | Frontend dependencies, optional asset authoring, backend and browser tests, reproducible setup and CI. Versions and exact setup belong to Phase 0. |

The chat considered Unity, Godot and Unreal for 3D. The desktop-browser target and direct access to web camera APIs favor Babylon.js for this plan. Start with placeholder geometry and independently test gesture recognition before coupling it to the arena.

## Components and data flow

1. **Input manager.** A keyboard and mouse adapter produces movement, aim, jump, sprint, slot and cast actions. A webcam adapter produces spell-related actions. The player controller and magic system receive the same action format regardless of source. A test adapter can replay representative inputs.
2. **Camera and recognition.** Request a video stream with consent. MediaPipe supplies timestamped landmarks. A pose and transition detector recognizes open palm, fist and extended index finger. A stroke recorder collects fingertip points while drawing. A rune matcher returns a candidate and score. Route the result to instant activation or spell preparation through a single gesture state machine.
3. **Game simulation.** Keep player movement and health, spells and inventory, enemy AI, combat, waves and scoring in game modules. A wave manager controls preparation and active combat. A run summary is finalized on death. The HUD reads health, selected spells, wave and score through the game state.
4. **Assets.** Load meshes, textures, animations and sounds separately from collision volumes and gameplay behavior. A proposed standard is GLB for 3D assets. Use configuration for asset selection, damage, movement, wave tuning and cooldown values. Standardize humanoid rigs where practical and verify replacements visually and in play.
5. **Web app.** Flask authenticates account and run requests, validates fields and derives ownership from the session. SQLite stores accounts and per-player results. The dashboard requests only the signed-in player's records and updates after a persisted result.

### Gesture and camera boundaries

Proposed transition states are idle, stable pose and drawing. Treat recognition events as transitions so holding a pose does not repeatedly fire. While drawing, let the recorder own completion and cancellation. Prototype how to distinguish rune completion from Barrier and how to reset safely on tracking loss before fixing the gesture policy.

Process camera frames, landmarks and in-progress strokes within the browser. Keep camera data out of the API, database, logs and evidence exports. Request video without audio and release camera tracks when the camera feature closes. Development uses a secure local context such as localhost and deployment needs HTTPS and camera permission. [MDN camera API](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

The lab and arena run [MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web) in a dedicated browser worker. The camera transfers one VideoFrame at a time where supported, with an ImageBitmap fallback. It skips intervening frames. The worker closes each frame and sends back landmarks. Gesture timing uses the capture timestamp. The arena discards results older than 200 ms and invalidates pending input when paused. If the worker cannot run, the browser uses synchronous tracking at about 15 scans per second.

### Proposed persistence contract

| Data | Proposed structure and constraints |
| --- | --- |
| Account | Stable ID, unique username, password hash. Username changes keep the account ID and run ownership. |
| Run result | Run ID, owning account ID, coins, highest wave, enemies defeated, combat duration and completion timestamp. Use a unique account-and-run key to make retries safe. Use server-side validation and a stable ordering for history. |

In the proposed flow, the browser finishes a run, presents the score and submits the same run identifier on retry. The server associates the result with the authenticated account, stores it once and returns the outcome so the dashboard can refresh. Authentication, input validation and idempotency protect ownership and storage integrity. Client-calculated scores remain client claims. Competitive score verification is outside this private-dashboard plan. Exact endpoint paths, schema/migrations, validation rules and retry UX remain open.

## Patterns and working layout

Use **Adapter** at input boundaries, **Strategy** when control schemes or enemy movement behaviors genuinely vary, and **State** for gesture transitions and enemy wind-up/attack/recovery. **Command**, **Observer** and **Factory** are candidates for actions, HUD updates and entity creation if direct code becomes hard to maintain. For course evidence, a proposed comparison is to implement one enemy behavior and then add a second, checking whether shared movement and collision code needs to change.

Proposed root folders are frontend/, backend/ and tests/. Split frontend source into input, gestures, player, magic, enemies, combat, world and UI as those features appear. Keep the six planning documents together at the root when approved for repository use. Confirm the local server entry points, dependency manifests and public hosting model during implementation. The public Review 1 planning site and a deployed playable game are distinct deliverables.
