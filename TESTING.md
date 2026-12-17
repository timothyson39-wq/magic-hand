# Magic Hand — Test plan

**December 15, 2026.** The [account-enabled Review 2 build](REVIEW-2.md) passed 56 gameplay and gesture checks, 2 wave design comparisons, 9 backend checks and 1 simulated round through sign-out. The earlier guest prototype passed 26 separate checks. Formal recognition and performance trials are planned. The thresholds below are proposed targets.

## Webcam frame pacing

The owner reported smooth rendering with the camera off and stuttering with it on. A browser smoke test used a synthetic 640 × 480 stream with a moving shape and the real MediaPipe model. All 65 submitted frames returned from the worker. After warmup, synchronous detection blocked the main thread for 25.6 ms per scan on average. Worker results arrived after 27.5 ms on average, including capture. These measure different things. The worker frees the main thread during inference. This test did not measure arena FPS or webcam recognition.

Pending in desktop Chrome — compare the same mouse turns while strafing with the camera off and on. Try Barrier, draw an L, then pause and resume while drawing. Check for smooth turns, responsive defenses and no stale spell after resume. If the pause menu shows compatibility mode, record that separately.

## Owner combat playtest and rune changes

The owner confirmed Haste recognition, Lightning chains, Barrier blocks against mage orbs and jumps over knight slams. Leap now uses an inverted V (∧). Blink remains a rightward line (→). Synthetic checks cover sharp and rounded peaks and rejection of straight upward strokes. Pending webcam check — alternate ∧, V and →, then try Space followed by E with Leap selected.

## Camera and spell guidance

Entering without a webcam shows how to reach the camera control with Esc. Permission and loading states have separate messages. While drawing, the rune instructions take priority over idle palm prompts. The simulated guest flow verifies the camera-off hint, hidden video and pause cleanup without requesting permission. Check the loading and drawing transitions on a real device.

## Camera frame pacing

Enable **Show FPS and hand tracking rate** in the arena settings. Compare the same view with the camera off and on in Chrome. Draw each rune, test Barrier and Burst, and repeat with four enemies. The overlay counts rendered frames and fresh tracking results per second. During sustained slowdown, one second without a detected hand lets the worker drop to 15 scans per second. The first detected hand restores the normal 30 scans per second target. After sustained slow frames with tracking, the 3D view can drop to 90% then 80% resolution. It recovers in steps after eight steady seconds per step. Turning the webcam off restores full resolution on resume. Check the preview and trail stay aligned.

The December 17 synthetic check at 1280 × 720 used the actual worker with a moving shape on a 640 × 480 stream. A 12-second sample after warmup with repeated Fireball and Lightning casts measured 0.41 ms per bitmap capture on the original build and 0.01 ms per direct capture after the camera change. Actual hand recognition and laptop performance need a physical webcam check.

A second comparison used four continuously replenished enemies, Fireball, Lightning and Heal, with a 3840 × 2160 render buffer in the in-app browser. The original 07fd00a and the updated build each ran for 12 seconds after 2.5 seconds of warmup. Render loop averages were 240.1 and 239.7 FPS respectively. The 95th percentile frame interval was 4.7 and 4.6 ms. Tracking averaged 24.2 and 25.5 results/s. Neither run recorded intervals over 25 ms. This is a synthetic stress check, not a measure of physical display refresh, camera driver overhead or live-hand accuracy.

## Reduced spell effects

The entry and pause menu follows the device's reduced-motion preference until the player overrides it for the tab. Reduced effects remove casting circles, Blink zoom and flash, impact sparks and Fireball tails. Bolt uses single lines and Burst shows one fixed floor ring. Attack warnings remain visible. The entry test checks system changes and manual override. Compare all four spells visually in both modes on the target laptop.

## Drag-look clicks

The fallback camera waits for five pixels of displacement before turning. Returning to the original point after a drag cannot cast. Simulated input checks release without a move event, a drag back to origin, cancellation, unrelated pointer capture loss and a small click. Pending playtest — compare click casting with drag look in a browser without pointer lock.

## Gameplay keyboard shortcuts

The simulated arena checks that browser shortcuts and input composition pass through without gameplay actions. Holding a slot number while scrolling no longer switches back on key repeat. Shift plus movement still works. Pending laptop check — hold 4, scroll to 5, release 4 and confirm selection stays on 5.

## Coin pickup confirmation

The score turns gold briefly and groups pickups within 1.15 seconds into one visible gain. Defeating enemies alone never triggers the gain. Automated checks cover a drop, rapid pickups, expiry and reset. Pending visual check — collect a knight's three coins and verify the score rises by three once, even if the pickups occur on separate frames.

## End-of-run attack tip

The results screen identifies the attack that depleted the last HP and suggests a response. The tip stays local and is excluded from saved history. Automated checks cover a swing, a slam and an orb arriving in one frame with and without Barrier. Pending visual check — verify the result and retry button are easy to find after a defeat.

## Crowded wall collisions

Three aligned enemies pushed against a side wall could end the cast only 0.73 meters apart. Coincident bodies now spread along the wall, with bounded extra passes for a packed group. The new test checks all four walls against the 0.9-meter spacing rule. Pending visual check — push a group toward a corner and check for overlapping armor.

## Fingertip guide

The arena and lab use a cyan aiming circle, a gold drawing endpoint and a larger coral ring at the last tracked point during a brief loss. The dark outline improves contrast against bright backgrounds. A simulated canvas verifies mirroring, resizing, pause and cleanup. Pending webcam check — confirm the same finger location stays highlighted when the trail begins.

## Interrupted camera feed

An active camera that disconnects or stops delivering fresh video for two seconds pauses the arena and clears gesture input. The timeout ignores time spent paused. A live feed with no hand visible still counts as fresh. Synthetic checks cover missing frames, duplicate frames, recovery and a long pause. Pending hardware check — unplug an active camera, verify that play pauses and resume only after restoring the feed or choosing to play without it.

## Rune slot cues

Each stored spell shows its drawing symbol and name. The plus sign identifies the first empty slot independently of the selected gold border. Drawing with full slots shows a warning before release. The simulated entry flow checks selecting slot 4 while slot 1 remains the next destination. Pending visual check — fill five slots, spend the middle one and verify that the plus sign moves there.

## Next-wave arrival guide

During preparation, amber octagons mark future enemy positions. An arrow points toward the center of the group relative to the camera. Automated checks compare the predicted row with spawned positions across five wave sizes and compositions. Pending visual check — cross the center line, verify that the row switches sides, then press N and check that the markers disappear.

## Mouse sensitivity

The entry and pause menu offers 50–150% look speed for both mouse capture and drag mode. The default is the previously tested 100%. Changes last until the page reloads. Automated checks cover scaling, reset, pause, discarded input and the existing maximum angle. Pending laptop check — compare 75%, 100% and 125% in Chrome and verify that resuming causes no sudden turn.

## Fireball trail

Each Fireball has a bright core and four tapering embers. The visual shrinks near the camera and reduced motion hides the tail. Collision size and damage stay the same. Automated checks verify trail direction, taper and launch clearance. Pending visual check — sprint while casting, then strafe to see two independent trails.

## Lightning Bolt aim preview

With Bolt selected, aiming at an enemy shows a gold target count beside the reticle. The estimate uses current positions and the same first-hit and jump rules as the cast. Tests cover misses, airborne aim, the four-target limit and a moving enemy breaking the chain. Pending visual check — pan across a mixed wave and confirm the count clears after switching slots.

## Health and Heal preview

The health bar has four segments. At 25 HP or less it turns coral and includes a low-health label. Selecting Heal previews the actual restore amount in text and a pale segment. Automated checks compare the preview with the resulting HP, including partial heals, and verify low health resets on restart. Pending visual check — compare 75 and 95 HP, then switch to another slot to clear the preview.

## Barrier feedback

A blue line under “Barrier active” shows the remaining protection time. The block notice distinguishes swings, slams and magic orbs for 0.65 seconds independently of the enemy animation. Automated checks cover interruption after a block, recasting and expiry. Pending playtest — confirm the line disappears on the first hit and the notice matches the attack.

## Blink landing preview

Selecting Blink shows the destination on the floor and horizontal distance in the HUD. If no clear landing exists the ring disappears and the HUD says “Blink blocked”. Automated checks compare preview and cast across headings, walls, enemy clearance and airborne positions. Pending playtest — turn near a corner and check that the ring follows the heading, then switch slots to hide it.

## Arcane Burst preview

Holding an armed fist shows a 3-meter ground ring and live target count. Automated checks compare the count with casts from five positions and verify cooldown, preparation and inactive states. Pending playtest — approach two enemies in a line, wait until both count, then open your palm. Check that the preview disappears and the existing ripples start at the cast position.

## Tracking recovery

After losing the hand mid-rune, intermediate poses used to clear the pause before a fingertip was available. The original 230 ms window and resume radius now stay in effect through uncertain poses. Synthetic checks cover a distant return, a late return, a nearby return and closing the fist before the window expires. Pending webcam check — briefly point toward the camera during an L and return near its endpoint.

## Slow rune strokes

Synthetic fingertip jitter caused a slow rightward line to be rejected. For rejected strokes with at least 12 samples, the detector now retries once with small local corrections capped at 0.8% of normalized coordinates. Endpoints, accepted strokes and the displayed trail are unchanged. Automated cases cover Blink, Leap and Fireball plus stationary noise, reversed travel and backtracking. Pending webcam comparison — repeat slow and fast attempts with each hand and watch for extra false matches.

## Melee dodge timing

Melee checks use the player's position and approximate height at the end of the wind-up. Tests cover stepping into and out of reach and crossing the height threshold in both directions after contact. A late movement cannot change an earlier hit.

## Moving orb contact

Orb collisions now compare the paths of both the player and the orb during each simulation step. The checks include matched speed, crossing a trail after the orb passes, rising too late and descending safely. Blink changes the starting position before the step, so teleporting does not trace a vulnerable path.

## Slower frame rates

Each rendered frame advances up to three simulation steps of at most 50 ms each. Input rotation and HUD rendering run once per frame. The movement check compares travel from 8 to 144 FPS. Long stalls discard time above 150 ms to avoid sudden movement or a series of unseen attacks. Laptop frame pacing with the webcam remains unmeasured.

## Rune notices

Short messages expire after two active seconds, while drawing guidance stays visible during the gesture. The entry-point test selects slot 4, casts with E and checks that the empty-slot message clears. Pending check — try an offensive spell during preparation and confirm it stays stored with an explanation.

## Spell impact feedback

Fireball and Lightning Bolt impacts mark the reticle briefly in white for damage and gold for a defeat. Warm or blue sparks mark each affected enemy. Reduced motion disables the sparks. The automated check separates simultaneous defeats and damage from movement and misses. Pending visual check — compare a first Fireball on a knight with the finishing shot and test a chain against a group.

## Melee timing

The attack animation now starts its downswing before the damage check. The contact pose coincides with the end of the warning. Automated tests check continuity into recovery for both melee enemies. Verify visually that the sword and hammer land as the directional marks disappear. Damage, dodge and Barrier timing are unchanged.

## Arena startup and restart

From the project root with Node 24 and the Python environment activated, run the full automated suite. The entry-point fixture uses Node module hooks to reproduce the shared paths exposed by both servers. Python uses disposable test databases.

```sh
node --test arena/*.test.mjs lab/gesture.test.mjs review/waves.test.mjs
python -B -m unittest webapp.test_webapp review.test_journey
```

The Node entry-point check uses a simulated document, renderer and guest session. It verifies five slots, an attack warning, pause on blur, resume, game over and restart with 100 health. The Flask client checks that the local modules imported by the arena and lab are served as JavaScript. Check actual WebGL rendering, pointer lock, webcam and sound on the target laptop separately.

## End-of-run handoff

The game shows wave, score, defeats and combat time on death. A failed network save offers Retry save and a separate Restart without saving action. The result lives only in the current tab until saved. Closing or refreshing the tab can lose it. Automated tests use a simulated service failure and verify the retry sends the identical result. Pending visual check — verify both actions are reachable on a short laptop screen.

## Directional warnings

The prototype shows amber for a swing, pink for a mage charge and red for a slam. The bar fills until the attack releases. A brief red edge indicates lost HP. Automated checks cover relative directions, timing, interruption and cleanup. Pending visual check — turn away from two attackers, verify the marks rotate and clear, and confirm a blocked hit leaves no red edge.

## Mixed-wave regression

The isolated Python journey runs ten simulated waves, collects all 51 coins from 31 defeats and ends the run in wave 11. It checks that retrying the save produces just one history row. Inputs supply aim, casts and pickup locations directly. A separate Node test checks health bars, charging effects and warning cleanup when models are reused. Neither check measures visual quality, actual gesture accuracy or combat difficulty.

## Battle Mage

Automated checks cover spacing, cornered casting, charge interruption, locked aim, orb damage and cleanup, Leap, Barrier and two pickups. Pending playtest — sidestep during the pink charge in wave 3, check that the shot stays on the original line and try blocking while a second attacker approaches.

## Heavy Knight

Fireball feedback groups overlapping shots. A nonlethal hit followed by a miss should still say “Fireball hit”. The next independent volley starts fresh. Both cases are covered by the knight tests.

Prototype wave 5 introduces the armored knight. Automated checks cover the full-circle slam, warning interval, interrupts, evasion, two Fireballs and three pickups. Pending playtest — verify the red area aligns with the strike, the health bar halves after one Fireball, and no warning persists after defeat.

## Leap

The inverted V prepares Leap in combat or preparation. Automated checks cover casting after a normal jump during ascent, at the peak and on descent. Tests cover direction, minimum travel, instant-spell suppression, height, melee evasion and duplicate retention. Pending webcam check — compare raising the finger with a deliberate stroke after the steady hold. Try aiming down during Leap.

## Jump

Space jumps and E casts. The prototype uses a 1.1-meter arc and acceleration-limited steering. Automated checks cover momentum, landing, aiming from above, floor pickups and casting Blink midair. Pending playtest — check the camera arc near walls, sprint jumps, and Space while moving and casting.

## Sprint

Holding either Shift increases speed from 5 to 7 meters per second. Haste adds 3.25 meters per second to either pace. Automated checks cover diagonal travel, wall limits and combined speed. Pending playtest — release Shift while moving, then pause and resume to check key reset.

## Haste

The prototype uses a right-facing chevron. Synthetic checks cover two stroke shapes, spacing from other runes, speed, expiry, duplicates and wave carry-over. Pending webcam check — alternate Haste with V and Z, compare travel distance, and check pause and preparation timing.

## Chain lightning and enemy health

Automated checks cover 50 damage per target, a 4-meter jump limit, four targets per bolt, overlapping casts, Fireball finishing a wounded enemy and one coin per defeat. Pending visual check — in wave 2, let both enemies approach within 4 meters of each other. Cast one Z and look for a blue arc and two half-full red bars. Cast again while they remain grouped. Confirm both bars disappear, two coins drop and the next wave starts with no bars.

## Lightning Bolt playtest

Synthetic checks in [lightning.test.mjs](arena/lightning.test.mjs) exercise Z recognition, nearest-target selection, misses, consecutive casts and clearing active projectiles on the last hit. Pending webcam and visual check — alternate Z with L, V and a rightward line. Confirm the yellow Bolt slot, blue-white branches and hit or miss notice. Try aiming through two enemies and firing two copies in succession.

## Blink playtest

**Passed in owner playtesting.** The owner found the 5-meter distance appropriate, reported no issues with accidental triggers and rated rightward-line recognition acceptable. Recognition accuracy was not measured.

Automated tests cover a rightward line, drift and reversed strokes, consecutive casts, wall angles and crowded landings. Manual checks still unconfirmed include passing through a swordsman, stopping at a wall and retaining the spell when fully blocked.

## Simultaneous Fireballs and Burst feedback

The owner confirmed multiple projectiles work and suspected the Burst radius explains occasional misses. The owner preferred the increased 6-meter knockback with the radius held at 3 meters.

The owner reported unclear knockback, possible shielding by front enemies and a delay between Fireballs. Automated checks cover four simultaneous Burst targets including a rear body at the range edge, zero hits, independent shots, same-frame hits, duplicate coin prevention and clearing shots at wave end. Pending webcam playtest — look for purple ripples and a hit count when casting near a group, near a wall and out of range. Switch slots and fire two stored spells before either lands.

## Arcane Burst playtest

Automated checks cover nearby attackers, interrupted swings, walls, cooldown, inventory, tracking loss and immediate hand reversals. Pending webcam check — in wave 2, hold a fist until the separate purple icon says Open. Open your palm with both enemies nearby. Check that both move back, the ring refills over three seconds, and the slots stay unchanged. Try reopening immediately after Barrier and after a rune. Check for unwanted casts and confirm a deliberate Burst still works.

## Heal playtest

The owner confirmed healing worked and V and L were distinct, but V attempts were often missed. The revised detector accepts shorter return strokes, wider angles, rounded turns and small dips at the end. Synthetic checks cover these variations, L recognition with a slight upward flick, Barrier suppression, repeated healing between waves, combat healing and the health cap.

The owner reported substantially better V recognition after the revision. Attempt counts were not measured. Verify +25 HP after taking a hit and confirm a full-health cast keeps the spell.

## Arena spell bar

The owner confirmed slot switching and casting with Space. Automated checks cover five copies, overflow, empty selection, wraparound, E repeat suppression, refilling a gap and wave carry-over. Pending webcam check — store five Fireballs during preparation, attempt a sixth, then start the wave and try both casting controls. Confirm the gold border follows selection and Barrier leaves the slots intact.

## Barrier prototype check

- **Changed** — Adjusted palm detection to tolerate slightly bent fingers after the owner reported that their hand was tracked but Barrier never became ready.
- **Checked** — In a three-and-a-half-minute webcam trial, the owner noticed no unintended activations and reported that deliberate casting tracked well. Some extremely fast repeat attempts were missed. The owner judged that pace faster than they expect players to need. Attempt counts and timing were unmeasured. Four automated checks passed, covering palm and fist classification, one cast per deliberate transition, and cancellation after tracking loss or a delayed transition. Run these checks with `node --test lab/gesture.test.mjs`.
- **Next** — Check the new Fireball rune on the owner’s webcam, then measure gesture accuracy, response time and unintended casts over repeated trials.

## Stored rune prototype check

The original single-slot lab supported L for Fireball and V for Heal. The owner reported that Barrier and Fireball stayed separate and the other fingers did not start drawing. L recognition was better with their dominant right hand. Raising the index finger added an unwanted upward stroke, and pointing at the camera sometimes interrupted drawing.

The five-slot lab now counts target matches, other completed strokes and cancellations separately. Automated tests cover the tally. Pending check — try ten strokes per target with each hand, record the displayed fraction and cancellations, compare tracked frames per second and verify the fingertip marker follows the mirrored preview. Frame delay measures from animation frame timestamp through local detection and drawing commands. It excludes camera capture and display latency. Repeat with the same lighting in the arena.

The prototype waits for the fingertip to settle and can resume after a brief tracking gap near the end of the stroke. Automated checks cover those behaviors and isolation from Barrier.

The owner reported an improvement on the next webcam pass, but Fireball still required a precise L. The lab now checks for a clear downstroke and rightward turn, with room for tilt, an uneven leg length, and a rounded bend. Tests cover a rough L, a diagonal, and a backtracking scribble. On the next webcam pass, try the same down-right motion with each hand and check that the Barrier count stays unchanged.

## Experiment — Magic Testing Lab

**Research question.** Can players who enjoy demanding gesture controls intentionally trigger Barrier, Arcane Burst and stored runes on a laptop webcam with enough reliability and speed for real-time combat?

**Prototype.** Build a standalone page with a local preview and landmark overlay, fingertip trail, transition and rune results, five spell slots, a confidence or match-score display, timing, tracking/render FPS and reset. Start with three visually distinct single-stroke runes. Add the remaining candidates and explicitly compare confusable pairs such as Blink and Haste. Try slow motion for diagnosis and collect acceptance measurements in real time.

**Trial procedure**

1. Record device, webcam, browser, build or commit, lighting and camera placement. On the target laptop, use normal and dim light. Vary draw speed and centered versus off-center hand positions. Include both hands if handedness selection is implemented.
2. Use a fixed, documented number of trials for each gesture and each rune under each condition. Record intended action, recognized action, whether it stored or cast, and time from completed movement to visible feedback. Count missed detections and wrong recognitions. Keep negative trials for normal aiming, hand repositioning, incomplete gestures, occlusion and a hand entering or leaving frame.
3. Have a tester play for five minutes with the camera enabled, using normal controls and intentional spells. Count unintended activations separately. Repeat representative tests once integrated with the arena and compare rendering with tracking enabled and disabled.
4. Report attempt totals and recognition rates by gesture, rune and condition. Record confusion pairs, missed inputs, median and 95th-percentile latency and steady tracking/render rates. Log metrics without webcam frames, landmarks or captured finger trajectories.

| Measure | Proposed initial target | How to check |
| --- | --- | --- |
| Intentional instant-gesture recognition | At least 95% correct | Correct instant outcomes divided by attempts. Record misses, substitutions and repeat firing. |
| Intentional rune recognition | At least 90% correct | Correctly stored rune divided by attempts. Report by rune as well as overall. |
| Feedback latency | Under 150 ms after completion | Use synchronized capture and feedback timing where possible. Document how completion was marked and report median and 95th percentile before choosing the release statistic. |
| Hand tracking | 30 FPS | Count fresh landmark results over a timed window. |
| Gameplay rendering | 60 FPS | Measure rendered frames in a representative arena with tracking enabled and observe frame pacing. |
| Accidental activation | Zero in a five-minute normal gameplay trial | Count unintended instant effects, rune stores and stored casts. |

If accuracy depends heavily on lighting, motion or position, test simpler rune templates or revised pose transitions and retry the same conditions. If frame pacing suffers, compare synchronous inference with a Web Worker or controlled inference frequency under the same conditions. Use the findings to decide whether the recognition approach is ready for the next phase.

### Original research checked December 11, 2026

| Source | Observation and design implication |
| --- | --- |
| Google AI Edge, Hand Landmarker · official web docs | The browser API yields landmarks and handedness, and the web example makes a synchronous call for each processed video frame. Start with a local landmark pipeline and measure render contention. [Official documentation](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web) |
| Wobbrock, Wilson and Li, $1 Unistroke Recognizer · original project and 2007 paper citation | $1 compares two-dimensional, single-stroke paths against templates. Start with distinct unistroke runes and check which shapes people confuse. [Authors' project page and paper](https://depts.washington.edu/acelab/proj/dollar/index.html) |

**Assumptions to check.** Camera-tracked fingertip paths will remain distinguishable during live play and the cost of inference will fit the frame budget. The research supports the initial prototype choices. Only Magic Hand trials can establish actual accuracy, responsiveness and comfort on the target device.

## Training Arena prototype check

- **Changed** — Built a rectangular arena with a floor, four solid walls, WASD movement and mouse look. The in-app browser blocked pointer lock, so it uses drag-to-look there.
- **Checked** — The arena rendered in the in-app browser. Entering the arena, moving with W, dragging to turn, and pressing Escape to return to the entry screen were exercised. The owner then played in Chrome and reported that the arena felt good. Automated checks cover direction, diagonal speed, wall bounds, and mouse look limits.
- **Next** — Playtest the Swordsman’s dodge timing in Chrome.

### Mouse look follow-up

The owner reported occasional abrupt camera turns during play. The arena now uses lower sensitivity, ignores unusually large mouse events and the first movement after mouse capture, and limits the turn applied per frame. Tests cover normal motion, focus changes, large input events, and a burst of inputs with no delayed turn afterward. Retest in Chrome by sweeping the mouse, releasing and recapturing it, and repeating while webcam tracking is on.

The owner retried the updated arena and reported that mouse look felt much better.

## Swordsman encounter check

- **Changed** — The Swordsman walks toward the player, raises its sword and commits to a direction before swinging. The owner found the initial wind-up slow in a playtest, so it was shortened from 1.1 seconds to 0.8. The palm-to-fist gesture now activates a one-second Barrier that absorbs one hit. An unblocked hit costs 25 health.
- **Checked** — The browser showed the raised sword, damage, defeat, and a restart at full health in the initial build. Automated tests now also check the shorter wind-up, an in-range swing blocked by Barrier, the next swing after the shield is spent, and an expired shield.
- **Next** — In Chrome, enable the webcam and face the Swordsman. Cast Barrier when the sword goes up. Check for **Barrier blocked the swing** and unchanged health. Let a later swing hit with the shield off and check that health drops by 25. Repeat at the new wind-up speed to judge how the timing feels.

## Arena Fireball check

- **Changed** — The arena reuses the lab’s L-shaped rune and fingertip trail. A recognized rune fills one slot. Left-click fires along the reticle and consumes the slot. One hit defeats the Swordsman in this prototype.
- **Checked** — Automated tests cover rune completion without Barrier, empty-slot release, aiming, a swept hit, and a miss that ends at the arena boundary. The updated browser page loaded, displayed the casting instructions, and entered and paused the encounter. In the December 15 webcam playtest, the owner reported storing a Fireball and defeating the Swordsman with it.
- **Next** — Playtest the coin pickup and next-wave flow. Also verify that a miss spends the slot and an arena restart restores the enemy and empties the slot.

## Survival loop prototype check

Each defeated Swordsman drops one coin. Walk over the coin to add one point. The last defeat in a wave opens preparation. Press **N** to start the next wave with the same health and any stored Fireball. The owner confirmed the earlier wave counts and reported that sequential arrivals added little difficulty. The revised waves spawn the entire group together (1, 2, 2, 3, 3, then 4). Automated tests cover simultaneous approaches, spacing, shared Barrier timing, nearest Fireball impact, pickups, and carry-over. The owner confirmed multiple enemies now spawn together. Pending Chrome check — defeat one and confirm the survivor keeps moving or attacking. Collect all three coins through wave 2 and check that the score is three before starting wave 3.

**December 15 webcam playtest.** On the earlier one-Swordsman-per-wave build, the owner reached wave 10 with a score of 9. The playtest confirmed that the wave and scoring loop repeated through those rounds.

## Private run history check

- **Changed** — Added local Flask and SQLite account access and automatic saving on defeat. The private history shows the player’s best score, highest wave, and completed runs. The arena includes enemies defeated and combat time, with preparation time excluded.
- **Checked** — In a disposable browser session, created an account, saw an empty history, entered the arena and let the Swordsman end the run. The save confirmation appeared and the history showed a new wave-one result. Automated checks cover private access between two accounts, login and logout, password hashing, retry deduplication, persistence after restarting Flask, and combat-only timing.
- **Owner playtest** — The owner created an account, signed in, played one round, and confirmed that the result appeared in their private history.

## Account settings check

- **Changed** — Players can update their username or change their password from private history. Password changes require the current password and sign out other sessions.
- **Checked** — Automated checks cover invalid or duplicate usernames, rejection of a wrong current password, new-credential sign-in, session revocation, and preservation of existing run history. The local database upgrade passed SQLite’s integrity check with the same account and run counts.

## Gameplay checks

| Area | Planned check and expected result |
| --- | --- |
| Movement and world | Walk, aim, sprint, jump and land on several terrain slopes. Verify bounds and collisions. Airborne controls allow small corrections while momentum persists. Check Leap against a normal jump. |
| Instant gestures | Replay palm → fist and fist → palm. Observe one appropriate instant effect per deliberate transition and unchanged inventory. Test ordinary movement, held poses and exits from rune drawing for accidental casts. |
| Rune and slots | Start drawing from fist → index finger. Prepare six attempts with duplicates, cycle through empty and occupied slots in both directions, then use 1–5 to select directly. Cast with E and left-click. Verify held E does not repeat. Check a limit of five, one use per stored copy and independent instant abilities. |
| Proposed recovery behavior | Simulate an invalid rune, full inventory, denied permission, camera disconnect and tracking loss in mid-stroke. Check the agreed behavior after decision approval. The current proposals are feedback for rejected runes and full slots, safe cancellation on tracking loss and a developer keyboard path. |
| Spell effects | Check Fireball projectile damage, Lightning Bolt aim, Heal versus the HP cap, Barrier protection, Arcane Burst knockback without damage, and Blink, Haste and Leap movement. Verify tuned ranges and timings against the approved configuration when available. |
| Enemies and health | Observe each wind-up, attack and recovery. Test consecutive valid hits, no between-hit protection, no damage every frame and no passive healing. Verify death ends the run. |
| Waves and scoring | Clear one wave, wait in preparation, then manually begin another. Verify carry-over of health and unused spells and that preparation time is excluded from combat time. Test coin values and pickup-only scoring. Check final score on death and stat reset for a new run once the restart flow is defined. |
| Camera privacy | Inspect browser requests and logs during camera use and server persistence. Verify that only expected assets, application requests and run fields travel over the network. Confirm that camera frames, landmarks and paths stay local and that tracks end when the feature closes. |

## Story verification and automation

| Story | Planned evidence |
| --- | --- |
| S1 · Account access | pytest and Playwright registration/login/logout, duplicate and bad credentials, stored hash and anonymous access rejection. |
| S2 · Gameplay | Deterministic action fixtures for inventory, damage, wave and score rules. Playwright smoke-test the game and HUD. Use a physical camera for recognition, comfort and timing checks. |
| S3 · Saving results | Verify all five recorded stats, persistence after closing and reopening the game, combat-only timing and owner association. Replay the same completion event and concurrent retries to check that only one row exists. |
| S4 · Dashboard | Sign in with two accounts. Verify empty state, coin and wave bests, newest-first history, refresh after save and private access, including after logout. |
| S5 · Account management | Try invalid and duplicate usernames, wrong current password and a valid change. Verify the new credentials, persisted updates, stable run ownership and denial of changes to another account. |

Use fast JavaScript checks for pure game rules with a runner chosen during setup, pytest for Flask/SQLite, and Playwright for browser workflows. Use synthetic gesture input for repeatable automatic tests. Run a separate physical-camera pass for real input. Add test commands to [README.md](README.md) once the commands exist and have been verified.

For each performed check, record the build, steps, expected and actual behavior, pass/fail status, evidence link and any follow-up. For a classmate walkthrough of the Review 1 plan, use the task and evidence fields in [ROADMAP.md](ROADMAP.md).
