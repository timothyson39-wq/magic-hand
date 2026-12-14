# Magic Hand — Test plan

**Status:** Planned. No game, webcam prototype or product tests were run while drafting this bundle. The thresholds below are initial proposals and no results have been measured.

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

## Gameplay checks

| Area | Planned check and expected result |
| --- | --- |
| Movement and world | Walk, aim, sprint, jump and land on several terrain slopes. Verify bounds and collisions. Airborne controls allow small corrections while momentum persists. Check Leap against a normal jump. |
| Instant gestures | Replay palm → fist and fist → palm. Observe one appropriate instant effect per deliberate transition and unchanged inventory. Test ordinary movement, held poses and exits from rune drawing for accidental casts. |
| Rune and slots | Start drawing from fist → index finger. Prepare six attempts with duplicates, select by number key and click to release. Check a limit of five, one use per stored copy and independent instant abilities. |
| Proposed recovery behavior | Simulate an invalid rune, full inventory, denied permission, camera disconnect and tracking loss in mid-stroke. Check the agreed behavior after decision approval. The current proposals are feedback for rejected runes and full slots, safe cancellation on tracking loss and a developer keyboard path. |
| Spell effects | Check Fireball projectile damage, Lightning Bolt aim, Heal versus the HP cap, Barrier protection, Arcane Burst damage and knockback, and Blink, Haste and Leap movement. Verify tuned ranges and timings against the approved configuration when available. |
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
