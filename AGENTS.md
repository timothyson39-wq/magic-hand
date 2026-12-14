# Magic Hand — Working instructions for Codex

**Status:** Draft for owner review. These instructions are intended for use after adoption in the Magic Hand repository.

## Decisions and authority

- Read [SPEC.md](SPEC.md) for approved gameplay and account behavior, [ARCHITECTURE.md](ARCHITECTURE.md) for the technical plan, and [ROADMAP.md](ROADMAP.md) and [TESTING.md](TESTING.md) for the current milestone and its checks.
- Implement one approved, testable slice at a time. The owner makes game design decisions and tests the play experience. Codex implements, tests and reviews changes. Identify any gameplay decision that needs the owner's approval before committing it to the design.
- Explain the proposed work before changing project files, repositories or sites and proceed when the owner authorizes that scope. Read-only inspection and review can precede approval. Use small Git commits to preserve verified working versions during authorized development.

## Engineering rules

- Keep input methods, spells, enemy behavior and visual assets replaceable. Send gameplay actions through the input boundary. Keep collision and simulation rules independent of meshes and animations.
- Put tunable damage, movement speed, wave composition and cooldowns in named configuration alongside their consumers. Keep approved core rules visible and checkable.
- Keep camera processing local. Camera frames, landmarks and trajectories stay out of recording, uploads, telemetry and backend storage. Use synthetic fixtures or aggregate timing and outcome data as evidence.
- Keep private records behind server-side authentication and ownership checks. Hash passwords and verify one stored result per run, including on retries.
- Review generated work for behavior, clarity, security, browser performance and maintainability. Check licenses and attribution for dependencies, code samples, models, animations and audio before incorporating them.
- Use design patterns where they simplify a real change. Start with placeholders and a runnable slice, and grow module boundaries as needed.

## Evidence and handoff

- Run the affected automated checks and the manual checks in [TESTING.md](TESTING.md) before building dependent features. Record ambiguous results, device/browser conditions and any checks left pending. Include actual webcam tests on the target laptop when gesture behavior changes.
- Separate the difficulty of learning a rune from failures of camera recognition, accidental activation and performance drops. Bring measured evidence to design decisions.
- Keep requirements, architecture, status and setup documentation aligned with implementation. Summarize each checkpoint with **Changed / Checked / Next** and links to actual evidence when available.
- Use the course review to document the work. Keep the private reflection in Canvas. Ask the owner to resolve changes to scope if course requirements differ from the current project plan.
