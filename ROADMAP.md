# Magic Hand — Roadmap and review milestones

**December 15, 2026.** The owner reported submitting Review 1. The live research links work in both directions. The [Review 2 guide](REVIEW-2.md) follows the [Canvas assignment](https://njit.instructure.com/courses/70712/assignments/769199) and uses the account-enabled build on progress. Classmate evidence remains pending.

## Dream, Promise and Experiment

| Scope | Draft wording |
| --- | --- |
| **Dream** | A replayable fantasy arena game where players develop real skill in preparing and casting webcam-driven magic under pressure. Reliable controls and readable combat make that skill matter. |
| **Promise** · proposed first playable slice | In one simple arena, use WASD and mouse aim, cast one instant gesture and one stored rune against a telegraphed Swordsman, collect a dropped coin, prepare for the next wave and see the score upon death. Build the complete spell roster, enemy roster and private account flow as subsequent slices. Confirm this boundary before using it as an academic commitment. |
| **Experiment** · proposed | Can the target laptop recognize intentional hand transitions and distinct single-stroke runes reliably and fast enough for real-time combat? Compare lab results across lighting, position and draw speed, and verify that camera processing coexists with the game loop. |

### Concept comparison already on record

| Concept | Main trade-off |
| --- | --- |
| Last Delivery | A battery-limited grid delivery game with a small first implementation. Replay value depends on meaningful route choices. |
| Scrap Rush | A repeatable junkyard collection and dodge loop with a manageable arena. The owner found the concept too plain and shelved it. |
| **Magic Hand · selected** | Gesture casting gives the game a distinct skill to master. Tracking accuracy, accidental activations and render performance are the largest uncertainties. The simple arena keeps the scope focused on that risk. |

## Development phases

### Second local checkpoint · December 15

**Changed** — The outdoor field retains the flat combat area. Enemy movement scales after wave 6. Directional warnings, optional synthesized sound and post-wave coin guidance support mixed encounters. Pausing suspends hand inference. Hiding the tab stops the camera. Run summaries separate score, defeats and combat time and provide an explicit choice after a failed save.

**Checked** — See the [automated checks](TESTING.md#arena-startup-and-restart) for the simulated entry flow, asset routes, attack timing, sound transitions and mixed-wave save.

**Next** — Restart the local server to pick up the new field and sound routes. In Chrome, verify the view at ground level and during Leap, compare early combat with wave 7 or higher, check warnings and sound together and confirm the webcam stops when switching tabs. The field, pacing and cues are reversible prototype choices. Final art, balance and real-device performance remain open.

### Local gameplay checkpoint · December 15

The progress branch includes six stored runes, both instant spells, Shift sprint, Space jump and all three enemy types. E or left-click casts. Between waves the arena previews the next lineup and counts all uncollected coins. The entry guide scrolls on short screens. These are prototype defaults awaiting laptop playtesting.

Next, try a mixed wave with the webcam enabled. Compare Haste and Leap recognition with Blink, check whether the mage charge and knight warning are readable together, and verify that a finished run records coin score separately from enemies defeated. Leave the submitted review build unchanged.

The first playable prototype established the combat loop. Review 2 also requires registration, sign-in, a saved result and sign-out, so it includes account work from phase 6.

| Phase | Work and exit evidence | Depends on |
| --- | --- | --- |
| 0 · Foundation | Review and approve the specification. Establish dependency manifests, confirm tool versions and document a repeatable local launch. The repository contains the six planning documents. | Owner review |
| 1 · Magic Testing Lab | Build a standalone browser lab with preview and landmarks, fingertip trail, instant detections, rune matching, five slots, confidence/score, latency, FPS and reset. Run the proposed checks and record what to keep or revise. | Phase 0 |
| 2 · World | Run the low-poly arena with keyboard and mouse, sprint, jump, limited air control and collisions. | Phase 0, with the lab evaluated before combining inputs and gameplay |
| 3 · Magic | Connect instant actions and stored spells through the input boundary. Prove the initial slice with an instant gesture and a rune before filling the roster. | Phases 1–2 |
| 4 · Combat | Make one telegraphed Swordsman attack readable and test damage, health and healing. Add Battle Mage and Heavy Knight after validating shared behavior. | Phases 2–3 |
| 5 · Survival | Verify preparation and repeatable waves, carry-over, coin pickups, score and game over. Capture the first playable slice once it meets the agreed Promise. | Phases 3–4 |
| 6 · Web application | Verify registration, login, private per-user auto-save and dashboard, then account management. Use the five story checks as exit evidence. | Run result contract from Phase 5 |
| 7 · Assets | Replace placeholders with licensed low-poly models, animations, textures and sound. Check readability, rig compatibility and collision behavior. | Stable asset boundaries and playable combat |
| 8 · Integration | Test the complete game and account flow on the target laptop, rerun performance checks and fix regressions. Record release evidence and any remaining limits. | Phases 1–7 |

## IS218 Section 001 — Creative Project Review 1 planning archive

The checklist below preserves the original pre-submission planning record. The [research site](https://timothyson39-wq.github.io/magic-hand/) was subsequently published. The owner chose to skip the peer check.

This preparation checklist draws on the course notes, Review 1 planning discussion and Creative handoff. The handoff places the published research and plan in Review 1 and the first playable slice in Review 2.

| Evidence | Readiness | Outstanding evidence |
| --- | --- | --- |
| Idea comparison, concept and target player | Documented | Put the selected direction and rationale into the shared project record. |
| Project specification and five stories | Draft available | Owner review and submission-ready link to the approved record or specification. |
| Stack and technical plan | Draft available | Confirm the proposal and link the architecture, including the data and ownership flow. |
| Dream, Promise and Experiment | Draft available | Approve the small Promise and proposed experiment. |
| Research | Partially documented | Two first-party technical sources are checked in [TESTING.md](TESTING.md). Finish the dated research write-up with audience, observations, assumptions, a decision and the next check. Include a transcript if audio is used. Prototype measurements are pending. |
| Published Creative research and plan site | Pending evidence | Live Magic Hand planning-site URL and a check that it opens for the intended reviewer. |
| Career Research cross-links | Pending evidence | Live Creative and Career URLs plus a click-through check from each site to the other. |
| Magic Hand GitHub repository | [Repository created](https://github.com/timothyson39-wq/magic-hand) | Confirm access for the intended reviewer before submission. |
| Classmate review and GitHub issue | Pending evidence | Have a classmate try one task on the published plan, record their observation in an issue, link the response or change, and document the repeat check and outcome. |
| Project record and summary | Draft summary below | Assemble the live site, repo, specification, relevant issue, change and check links. Update the summary to reflect what actually happened before filing. |
| Private reflection and Canvas submission | Unverified | Verify the exact prompt, required fields, rubric and due date in Canvas. Complete the private reflection there and confirm receipt of the Creative Review 1 submission. |

**Planned peer check.** Ask a classmate to open the Magic Hand plan and explain how one instant spell differs from preparing and releasing a stored spell. Ask them to find the link to Career Research. Record where they hesitate, what changed and whether repeating the task resolves it.

**Changed** — Documented Magic Hand's game design, five stories, technical plan and gesture experiment. **Checked** — Compared the planning chat with the Creative handoff and checked two original technical sources. **Next** — Approve and publish the plan, verify both cross-links, capture peer feedback and a repeat check, and confirm Canvas requirements.

[Canvas — Creative Project Review 1](https://njit.instructure.com/courses/70712/assignments/769198) · [Canvas — IS218 three-project overview](https://njit.instructure.com/courses/70712/pages/is218-001-three-projects)
