# Magic Hand | Creative Project Review 2

**First playable build · December 15, 2026**

[Browse the checkpoint](https://github.com/timothyson39-wq/magic-hand/tree/db028e0cb3c12997a7d905b9db99123d4ded4643) · [Download its source ZIP](https://github.com/timothyson39-wq/magic-hand/archive/db028e0cb3c12997a7d905b9db99123d4ded4643.zip) · [Research and plan](https://timothyson39-wq.github.io/magic-hand/)

The first playable build tests whether a player can switch between an instant defensive gesture and a drawn attack while moving through a first-person arena. One Swordsman approaches per wave. The player can dodge, block, or prepare a Fireball, defeat the enemy, collect a coin and decide when to start the next wave.

## Try the checkpoint

Download the checkpoint ZIP above and extract it. Use a desktop browser with WebGL, a webcam, keyboard, mouse and an internet connection for the graphics runtime and hand model. The game runs locally. The research page describes the project.

1. From the extracted folder containing `lab`, run `node lab/serve.mjs` with Node.js. Open [the local arena](http://127.0.0.1:4173/arena/) in Chrome. No account is needed.
2. Select **Enable webcam**, allow camera access, then **Enter arena**. Move with WASD and aim with the mouse. Drag to look if mouse capture is unavailable.
3. When the Swordsman raises its sword, close an open palm into a fist to cast Barrier. The shield absorbs one hit during its one-second window.
4. Begin with a fist, extend the index finger and hold still. Draw an L down and right in the mirrored preview, then close your fist. Aim and left-click to release the stored Fireball.
5. Walk over the coin. The score increases on pickup. Take as long as needed to prepare, then press **N**. Let health reach zero to see the wave and final score.

## Evidence and iteration

| Observation | Change or result | Evidence |
| --- | --- | --- |
| Raising the index finger added an unwanted stroke. Closing a rune also ends in a fist, just like Barrier. | Wait for a steady fingertip before drawing and suppress Barrier during rune capture. The player reported storing a Fireball and defeating the Swordsman. | [Detector tests](https://github.com/timothyson39-wq/magic-hand/blob/db028e0/lab/gesture.test.mjs) · [Fireball tests](https://github.com/timothyson39-wq/magic-hand/blob/db028e0/arena/fireball.test.mjs) |
| The first attack felt slow. | The wind-up changed from 1.1 to 0.8 seconds. Tests cover dodging, damage and a one-hit Barrier. | [Combat tests](https://github.com/timothyson39-wq/magic-hand/blob/db028e0/arena/swordsman.test.mjs) |
| Could a player repeat the survival loop? | The player reported reaching wave 10 with 9 points in the single-enemy build. | [Wave and pickup tests](https://github.com/timothyson39-wq/magic-hand/blob/db028e0/arena/survival.test.mjs) · [Playtest notes](TESTING.md) |

**Reproduction check.** All 26 checks passed on Node.js 24.24.0 in a fresh extraction of commit `db028e0`. Run the following from the extracted folder.

```sh
node --test arena/*.test.mjs lab/gesture.test.mjs
```

The automated checks use synthetic inputs. Webcam observations are player reports. Recognition rates, latency and frame rates have yet to be measured. Rough L strokes can still be missed. Hand tracking runs in the browser. No webcam footage is included.

## Later development

The [progress branch](https://github.com/timothyson39-wq/magic-hand/tree/progress) adds simultaneous enemies, five slots, Heal, Arcane Burst, Blink, independent Fireballs, smoother mouse look and optional local accounts with private run history. These features came after the first playable checkpoint.

The [later implementation](https://github.com/timothyson39-wq/magic-hand/tree/90f60832c669865ebe197814d28d241e86b2bf92) passed 56 gameplay and gesture checks plus 9 backend checks with Python 3.12.14. See the [setup guide](README.md) for the Flask server and [test notes](TESTING.md) for playtest results. Next, measure recognition over repeated attempts and compare results during combat with the standalone lab.
