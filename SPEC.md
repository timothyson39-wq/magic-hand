# Magic Hand — Project specification

**Status:** Pre-production · draft for owner review  
**Decision source:** Review 1 Checklist planning discussion

**Confirmed** means the design was agreed in the planning chat. **Proposed** means a working direction or candidate behavior awaits validation or approval. **Unknown** means the decision or evidence is still open. These labels describe the plan. Implementation and test status are tracked in [ROADMAP.md](ROADMAP.md) and [TESTING.md](TESTING.md).

## Confirmed game design

Magic Hand is a low-poly, first-person fantasy arena survival game for desktop browsers. It is for players who enjoy niche, immersive games that reward patience, practice and mastery. The challenge should come from learning spells and making decisions under pressure. Correct gestures that the camera fails to recognize are a usability problem.

- **Arena.** A small open field with a few hills, scattered trees and optional rocks. Use low-poly human enemies in a medieval fantasy setting.
- **Controls.** Move with WASD, aim with the mouse and sprint with Shift. Space jumps. E or left-click casts. Airborne movement retains momentum with limited steering. Exact movement tuning is open.
- **Combat.** Fight endlessly escalating waves until death. Enemy attacks have readable wind-up, attack and recovery phases. The between-wave design gives the player unlimited preparation time and lets them manually start the next wave. Health and unused spells carry over. Healing comes from magic only.
- **Health.** Start at 100 HP. There is no passive regeneration or post-hit invulnerability. Enemy attacks resolve at distinct intervals. Death ends the run.
- **Score.** Defeated enemies drop collectible coins. Collecting coins increases the score, which starts at zero and is shown on death. Coins serve as score only. Wave count and other run statistics supplement it.
- **Beta scope.** Focus on survival and the existing spell system. Puzzles, quests, progression, spell unlocks, permanent upgrades and gesture-only movement are deferred.

| Enemy | Role | Attack warning and response window |
| --- | --- | --- |
| Swordsman | Closing melee attacker | Raises sword before a quick strike |
| Battle Mage | Keeps distance and fires projectiles | Prototype wave 3, 100 HP. Tries to stay 4.5–7 meters away. Locks aim for a 1.15-second pink charge, then fires a 20-damage orb at 6 m/s. Sidestep, Leap or block. |
| Heavy Knight | Slow, durable melee threat | Prototype wave 5, 200 HP. A red 3.2-meter circle warns of a 40-damage slam after 1.35 seconds. Jump clear, interrupt, block or retreat. |

The approved initial coin drops are 1, 2 and 3 for Swordsman, Battle Mage and Heavy Knight respectively. Keep these tunable. Exact wave counts, escalation formula, attack timings, damage and health values for enemies are open.

**Prototype escalation.** Enemy walking speed increases from wave 7 onward. The bonus reaches 20% at wave 14 and approaches 40% over long runs. The preparation preview reports the next bonus. Wind-ups, recovery, projectile speed, damage, health and the four-enemy cap stay fixed. These tuning values need playtesting.

## Confirmed spell rules

Combat and spell casting run in real time. Slow motion is available as a development and testing concept only. A player can cast two instant spells through hand transitions or prepare a rune to use later. Draw a rune with the index finger after transitioning from a fist to an extended index finger. A recognized rune stores one spell. Runes fill the first empty slot. Keys 1–5 select directly. Scrolling up or down cycles backward or forward through all five slots, including empty slots, with wraparound. E or left-click releases the selected spell. A stored spell is consumed on use and duplicate copies may occupy separate slots. Instant spells bypass inventory. The game uses no mana.

| Spell | Input and category | Intended effect |
| --- | --- | --- |
| Barrier | Open palm → fist · instant defense | Creates a protective shield around the player |
| Arcane Burst | Fist → open palm · instant offense | Testing knockback only. Interrupts all enemy bodies overlapping a 3-meter radius, including those behind others, and pushes them up to 6 meters. Damage deferred. |
| Fireball | Rune · stored offense | Multiple projectiles can fly independently. Each deals 100 damage to the first enemy in its path. Swordsmen start at 100 HP and show a health bar when damaged. |
| Lightning Bolt | Rune · stored offense | Z rune. Instant first hit, then jumps every 0.12 seconds to the nearest unhit enemy within 4 meters of the previous target. Up to four targets take 50 damage each. A miss spends the selected copy. No cooldown. |
| Heal | Rune · stored healing | V rune. Restores 25 HP up to 100, retaining the spell at full health. During testing, usable in combat and preparation without a cooldown or per-wave limit. |
| Blink | Rune · stored movement | Inverted V (∧) with the rightward line retained as an alternate. Teleport up to 5 meters along the horizontal facing direction, through enemies to a clear landing inside the arena. No cooldown. Keep the spell if blocked. |
| Haste | Rune · stored movement | Prototype &gt; rune. Move 65% faster for 5 seconds, including preparation. Additional copies stay stored while active. |
| Leap | Rune · stored movement | Prototype upward line. Launch from the ground to 2.2 meters. The player can clear a swing above 1.4 meters. After a normal jump, Leap resets vertical speed to add 2.2 meters from the cast height. Only one Leap is allowed per flight. |

## Open spell and run decisions

| Decision | Status and working proposal |
| --- | --- |
| Casting hand | **Open.** Let the player choose either hand in settings. Default and mirroring behavior are undecided. |
| Ending a rune | **Open.** Close the fist to recognize and store a rune. Resolve this input in the current drawing state to avoid triggering Barrier or another spell. |
| Inventory full | **Open.** Reject the new spell and show feedback. Keep the five existing spells. |
| Unrecognized rune | **Open.** Show a failure indicator and leave the inventory and effects unchanged. |
| Tracking loss | **Open.** Cancel an unfinished gesture and reset transition history on reacquisition. |
| Repeated casting | Arcane Burst has a 3-second prototype cooldown and a separate HUD indicator. Final cooldowns and gesture timing remain open. |
| Camera unavailable | **Open.** Propose a keyboard input adapter for development and automated testing. A player-facing fallback mode is undecided. |
| Rune and movement tuning | **Open.** Rune shapes and templates, confidence thresholds, spell potency and durations, Blink collision behavior, Leap height, exact air control and airborne casting are for the prototype and playtests. |
| Wave and retry controls | **Open.** Start-next-wave key, restart flow, HUD layout and save-failure UX are undecided. |

Local-only webcam processing with no recording or uploads is the privacy baseline for the technical plan. See [ARCHITECTURE.md](ARCHITECTURE.md).

## Five approved user stories

| Story | Player goal | Acceptance checks |
| --- | --- | --- |
| S1 · Account access | Create an account and sign in to keep survival records. | Register with a unique username and password. Reject duplicates and incorrect credentials. Store passwords securely hashed. Sign in and sign out. Require authentication to access private records. |
| S2 · Gameplay | Survive waves with gesture magic and collect coins to improve my score. | Start at 100 HP and zero coins. Move with WASD and aim with the mouse. Recognize the agreed hand transitions and runes. Store up to five single-use spells. Verify effects across offense, defense, healing and movement. Drop collectible coins on enemy defeat, count pickups toward score and continue through waves until death. Display final score on death. |
| S3 · Saving results | Automatically keep a record of each completed run. | Save once on death for the signed-in player. Store collected coins, highest wave reached, enemies defeated, combat survival time excluding preparation, and date/time. Records survive closing the game. Reject ownership overrides and prevent duplicate saves of one run. |
| S4 · Personal dashboard | See my past runs and personal bests so I can track improvement. | Show highest coin score and highest wave, plus runs newest first. Refresh after a completed run and show a useful empty state. Block access for logged-out users and keep each player's history private. |
| S5 · Account management | View and update my account details securely. | View my own info and update username and password. Require the current password for a password change. Reject invalid or duplicate usernames and changes to other accounts. Preserve updates after logout and keep existing run records. |

Private history is in scope. Account deletion, password recovery, email verification and public leaderboards were discussed as beta deferrals. See [TESTING.md](TESTING.md) for planned verification.
