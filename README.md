# Magic Hand

Magic Hand is a first-person fantasy survival game for desktop browsers. Move and aim with keyboard and mouse, then use your webcam to prepare runes or cast instant spells. Survive endless waves, collect coins and improve your personal best.

**Final product** — [Project article](https://timothyson39-wq.github.io/magic-hand/portfolio/) · [Play as a guest](https://timothyson39-wq.github.io/magic-hand/portfolio/arena/) · [Run with private accounts](#sign-in-and-save-runs)

The web demo runs on GitHub Pages. It keeps scores only during the round. The full Flask build adds sign-in, personal history, profile settings and password changes. To reproduce the static export after installing Flask, run `python -m review.export_guest ../guest-site` in the project environment. The destination should be new. The portfolio article is maintained separately on the plan branch.

**Review 4** — [Improve and Hand Off](REVIEW-4.md#improve-and-hand-off) includes the tested download, setup, changes and CI results. Use Flask on port 4175 for accounts. The Node server below runs the guest game only.

[Review 3 · Integrated Build](REVIEW-3.md) records the original account journey.

[Review 2 · First Working Slice](REVIEW-2.md) records the earlier controls and build.

## Current local playtest

Use the `progress` branch and restart the local server before opening the arena. The new field and sound files need the updated server routes. No account is required for guest play.

1. Open **Mouse sensitivity and effects** to tune look speed or reduce flashes. The original 100% speed remains the default.
2. Enable the webcam and watch the fingertip circle change from cyan to gold. A coral circle marks where to resume after brief tracking loss.
3. Draw a rune and close your fist. The plus sign marks the next storage slot. The gold border shows which slot E will cast.
4. Try the live previews. Blink shows its landing ring, Heal shows recoverable HP and Lightning Bolt estimates the number of targets. Hold a fist to see the Burst radius and target count.
5. Between waves, follow the coin arrow for pickups. Amber octagons show where enemies will appear when you press N.

The [test notes](TESTING.md) distinguish automated checks from pending webcam, WebGL and balance trials.

## Prototype controls

| Input | Action |
| --- | --- |
| WASD and mouse | Move and aim |
| Hold either Shift | Sprint in the movement direction |
| Space | Jump with your current momentum and limited steering |
| Open palm → fist | Cast Barrier instantly |
| Fist → open palm | Cast Arcane Burst instantly |
| Fist → extend index finger | Start drawing a rune for storage |
| 1–5 or mouse wheel | Select a slot, including empty slots |
| E or left-click | Cast the selected spell |

The game runs in real time. The camera is intended for local gesture processing with no recording or uploads. The rune finish gesture, casting hand and camera fallback behavior are open. See [SPEC.md](SPEC.md).

## Setup and running

### Run the Training Arena

Under **Mouse sensitivity and effects**, turn on **Show FPS and hand tracking rate** to compare rendering and webcam performance. The game automatically reduces 3D resolution during sustained webcam slowdowns and restores it as performance recovers. **Reduce spell motion and flashes** keeps the projectile cores, simple bolts and attack warnings visible.

Choose **Test Grounds** from the arena menu to start in an empty room without waves or saved scores. Press **P** to cycle between Swordsman, Battle Mage and Heavy Knight. **Right-click** to spawn the selected enemy ahead of you (up to four at once). They attack normally. Draw runes normally or press **F** to cycle through the six stored spells in your selected slot. **E** casts and **R** clears the room, slots and cooldowns and returns you to half health for testing Heal. Barrier and Arcane Burst use webcam gestures.

From the repository root, run `node lab/serve.mjs` and open [the local arena](http://127.0.0.1:4173/arena/) in a desktop browser with WebGL. The browser downloads the pinned Babylon.js runtime. Select **Enter arena**, use **WASD** to move, and look with the mouse. If the browser blocks mouse capture, the arena uses click-and-drag look. Press **Esc** to return to the entry screen. Run `node --test arena/movement.test.mjs` to check movement, wall limits, and mouse look.

The outdoor training field keeps the same flat 24 × 20 meter play area. Low stone walls mark the movement limits, even during Leap. Colored banners mark the four sides, and the central ring shows a 3-meter radius for practicing Burst from the center. Pines and hills are scenery outside the boundary. Restart any server already running before this update so it serves the new field module.

Optional sound starts off. Select **Sound off** to enable short synthesized cues for enemy warnings, spell storage and casting, damage, blocks, pickups and wave clears. Press Esc to change the setting. No microphone or audio files are needed.

Leaving the arena window pauses the run. Esc pauses tracking while the camera can remain enabled. Switching to another tab or minimizing the browser turns the camera off in both the arena and the lab. Re-enable it when you return, then select **Resume arena** to continue a paused game.

The Swordsman walks toward you, raises its sword, and swings after a 0.8-second wind-up. Use WASD to move out of reach or choose **Enable webcam** before entering to use Barrier. Show an open palm until **Barrier ready** appears, then close your fist as the sword goes up. A Barrier lasts one second and absorbs one hit. An unblocked hit costs 25 health. At zero health, select **Restart arena** to try again.

For **Arcane Burst**, hold a fist until the purple star beside the five slots says **Open**, then show your palm. During combat this interrupts swings and pushes enemies within 3 meters back up to 6 meters without damage. It spends no slot. Purple ripples mark the cast location. All enemies whose bodies overlap the 3-meter circle flash violet, even behind other enemies. Walls can shorten the push. The HUD reports the number hit or that nobody was in range. The ring and timer show the 3-second cooldown, even if you missed. After Barrier or a rune, keep your fist closed for half a second to arm Burst deliberately.

To fight back, draw the L-shaped **Fireball** rune as in the Gesture Lab. Each L fills the first empty slot, up to five. Scroll up for the previous slot or down for the next, wrapping through all five. Press 1–5 to select directly. Aim and press E or left-click during combat to spend the gold-bordered slot. A miss still spends the spell. Switch to another loaded slot and cast again immediately. Each Fireball travels independently.

For **Heal**, draw a V from top left to bottom center to top right in the preview, then close your fist. Select the green Heal slot and press E or left-click to restore up to 25 HP. Heal works during combat and preparation with no cooldown or per-wave limit. At 100 HP the spell stays stored.

For **Blink**, draw a line from left to right and close your fist. Select the blue slot and press E or left-click. You teleport up to 5 meters forward, even through enemies, stopping at the farthest clear spot before a wall. A blocked cast keeps the spell. You can practice between waves and cast consecutive copies without a cooldown.

For **Lightning Bolt**, draw a Z in one stroke in the mirrored preview. Move right, diagonally down-left, then right. Close your fist to store it. Select the yellow Bolt slot, aim and press E or left-click during combat. The first strike is instant. Every 0.12 seconds the bolt jumps to the nearest unhit enemy within 4 meters of the last target, up to four targets total. Each takes 50 damage. Damaged swordsmen show a red bar above their heads. A miss spends the spell. You can fire another stored copy immediately.

During preparation the gold arrow points toward the nearest uncollected coin relative to your view. Turn until the arrow points up and walk forward. Press N to start the next wave at any time. Remaining coins stay on the field.

From wave 3, one **Battle Mage** replaces a Swordsman. Watch for the pink glow. Move sideways once it starts charging, Leap over the orb or block it with Barrier. The mage drops two coins. Clearing the wave removes incoming orbs.

Each coin you walk over adds one point. Swordsmen drop one coin. From wave 5 one Heavy Knight replaces a Swordsman. It takes two Fireballs to defeat and drops three coins. Jump, block or leave its red circle to avoid the slam. Enemies spawn together on the far side of the arena: one on wave 1, two on waves 2–3, three on waves 4–5, and four from wave 6 onward. Each Swordsman has 100 HP. A Fireball deals 100 damage to the first enemy in its path. Barrier absorbs one hit even if several swings land together. After the last enemy falls, you have unlimited time to prepare another rune. Press **N** when you are ready. Health, all stored spells, and uncollected coins carry over. At zero health, the entry screen shows the final score and wave.

For **Haste**, draw a right-facing chevron (&gt;) from the upper left toward the right and back down-left. Teal streaks frame the screen during the five-second speed boost (+65%). Reduced effects keeps a steady glow. The timer includes preparation and freezes on pause. Recasting while active keeps the copy.

For **Leap**, draw an upside-down V (∧) up-right then down-right and close your fist. Jump with Space, then press E near the peak to gain another 2.2 meters. Casting Leap directly from the ground also works. You can use one Leap per flight. Extra copies stay stored until landing.

### Run the local Gesture Lab

From the repository root, run `node lab/serve.mjs` and open [the local lab](http://127.0.0.1:4173/). Use a desktop browser with a webcam and an internet connection for the MediaPipe runtime and model. Select **Start camera** and allow access. Show an open palm until **Barrier ready** appears, then make a fist. The count should increase once. Try holding the fist, moving normally, and moving your hand out of frame before returning with a fist. Those actions should leave the count unchanged. **Stop camera** releases the webcam.

The lab is an early prototype. Its pose thresholds are starting values for testing on a real webcam. See [TESTING.md](TESTING.md) for the planned experiment.

To try the Fireball rune, choose **Fireball** as your practice target. Start with a fist, extend your index finger and wait for **Drawing rune**. Draw an **L** down then right in the mirrored preview. Close your fist to store it. The Barrier count should stay the same.

The lab fills five slots in order. Click a slot, press 1–5 or scroll over the slots. **Cast stored spell** clears just the selected slot. Recognition still counts when all slots are full. Changing the target clears the practice tally. Reset or restarting the camera clears all counts and slots. Optional landmarks and results stay in the browser.

### Sign in and save runs

Run the arena with Flask to enable accounts and private history. From the repository root, use PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -B -m flask --app webapp run --port 4175
```

Open [the arena on port 4175](http://127.0.0.1:4175/arena/), select **Sign in to save runs**, and create an account. Return to the arena before starting a run. On defeat, the arena saves your coin score, highest wave, enemies defeated, combat time, and completion time. Open **Private run history** to see your bests and completed runs. Preparation time is excluded. Guest runs remain playable.

SQLite stores accounts and results in `instance/magic-hand.sqlite3`. The local server generates a fresh session secret when it starts, so sign in again after a restart. To keep sessions across restarts, supply a private `MAGIC_HAND_SECRET` through the environment. The development server binds to localhost. Run backend checks with `.venv\Scripts\python.exe -B -m unittest webapp.test_webapp`.

Open **Account settings** from **Private run history** to update your display name, username or password. The display name only changes your history heading. A password change requires your current password and signs out other sessions. Your saved runs stay attached to your account.

### Planned game setup

- **Planned prerequisites.** A desktop browser, webcam, keyboard and mouse. Local development is expected to use Git, Node.js/npm and Python. Blender is optional for asset work. Docker is part of the proposed reproducible setup.
- **Full game setup.** Account settings work locally. Production hosting remains open.
- **Camera access.** Use a secure context such as localhost for local development or HTTPS when hosted, and grant browser camera permission. [MDN camera API](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## Review the plan

| Document | What's inside |
| --- | --- |
| [SPEC.md](SPEC.md) | Gameplay, spells, controls, five user stories and unresolved decisions |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Technology choices, component boundaries, local camera pipeline and persistence |
| [AGENTS.md](AGENTS.md) | Draft working instructions for Codex |
| [ROADMAP.md](ROADMAP.md) | Development milestones, Dream / Promise / Experiment and Review 1 readiness |
| [TESTING.md](TESTING.md) | Gesture experiment, primary sources, planned acceptance checks and evidence |

[Creative research](https://timothyson39-wq.github.io/magic-hand/) · [Career research](https://timothyson39-wq.github.io/career-research/)
