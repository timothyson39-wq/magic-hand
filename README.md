# Magic Hand

Magic Hand is a planned low-poly, first-person fantasy arena survival game for desktop browsers. Move and aim with keyboard and mouse, then use your webcam to prepare runes or cast instant spells. Survive endless waves of human enemies, collect their coins and improve your personal best.

**Stage:** Pre-production. This repository contains the project specification, technical plan and proposed tests for owner review. Game implementation is pending.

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

- **Planned prerequisites.** A desktop browser, webcam, keyboard and mouse. Local development is expected to use Git, Node.js/npm and Python. Blender is optional for asset work. Docker is part of the proposed reproducible setup.
- **Installation and launch.** Runtime versions, installation commands, game and lab launch commands, database initialization, environment variables and browser support are pending implementation. Phase 0 should document and verify a repeatable setup before publishing commands.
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
