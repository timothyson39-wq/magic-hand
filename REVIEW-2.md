# Magic Hand | Creative Project Review 2

**First Working Slice · December 15, 2026**
[Download the working app](https://github.com/timothyson39-wq/magic-hand/archive/29c77008a7bf2be87b7aec2b053179bdff074340.zip) · [Source](https://github.com/timothyson39-wq/magic-hand/tree/29c77008a7bf2be87b7aec2b053179bdff074340) · [Creative research](https://timothyson39-wq.github.io/magic-hand/) · [Career research](https://timothyson39-wq.github.io/career-research/)

**Changed** — A player can create an account, sign in, play a survival round, save the result automatically and sign out.

**Checked** — A simulated round produced one point at wave 2. A repeated save left one record. A second account saw an empty history.

**Next** — Have a classmate try the account and game flow, respond to the issue they file and ask them to repeat the task after any fix.

## Run the app locally

Use the linked ZIP or the **progress** branch. The earlier [gameplay prototype](https://github.com/timothyson39-wq/magic-hand/tree/db028e0) lacks accounts. The research site describes the game. The Flask server below runs it with accounts.

Extract the ZIP. Open PowerShell in the folder containing requirements.txt. Use Python 3.12, Chrome with WebGL, a keyboard, a mouse and an internet connection for packages and browser libraries. A webcam enables spells. A player can finish and save a round without it.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -B -m flask --app webapp run --port 4175
```

1. Open [the local sign-in page](http://127.0.0.1:4175/login). Choose **Create an account** and use a unique test username and a disposable password. Registration signs you in. Sign out, then sign in again.
2. From history, select **Play Magic Hand**. Enable the webcam if desired and enter the arena. Move with WASD, look with the mouse and dodge when the Swordsman raises its sword.
3. To score, hold a fist, extend the index finger and hold still. Draw an L down and right, then close the fist. Aim and press Space with the loaded slot selected. Walk over the coin and press N to start the next wave. A defeat alone awards zero points.
4. Let health reach zero. Wait for the save confirmation, then open **Private run history**. Compare the newest score and wave with the result. A zero-point round is valid.
5. **Sign out** and reopen [history](http://127.0.0.1:4175/history). It should require sign-in. Sign back in to confirm the run remains. Use the same local server and database throughout.

## Evidence

The owner tested the browser game, registered, signed in, played a round and saw it in history. The owner also reported reaching wave 10 with 9 points on the earlier single-enemy build. Those observations are separate from the automated checks below.

| Question | Expected result and observed outcome | Reproduce |
| --- | --- | --- |
| When does a point count? | A kill drops a coin. Score stays at zero until pickup, then becomes one. Preparation adds no combat time. Passed. | [Simulated round](review/round.mjs) and [survival rules](arena/survival.test.mjs) |
| Does a real game result survive sign-out? | One defeat, one pickup, wave 2. The simulated player died after 5.45 seconds of combat. The server accepted the first save and recognized a retry. One row remained after signing back in. Passed. | [Account journey](review/test_journey.py) |
| Who can read the result? | A signed-out request redirected to login. A separate test account saw no runs. Passed. | [Access and persistence checks](webapp/test_webapp.py) |

The journey uses synthetic input, the game's simulation and result formatter, Flask's test client and a temporary SQLite database. It bypasses browser rendering, physical gestures and the browser's network request. Real webcam accuracy and latency remain unmeasured.

### Design experiment — does the wave rule need Strategy?

[Run the comparison](review/waves.test.mjs) · [Game implementation](arena/survival.mjs)

The intended enemy counts for waves 1–8 were **1, 2, 2, 3, 3, 4, 4, 4**. The test compared a direct formula, a Strategy version that accepts a counting function, and the actual wave transitions. All three produced that sequence.

A second check tried a hypothetical practice mode with one enemy on every wave. The direct version needed a conditional. The Strategy version accepted a new function without changing the planner. Both produced eight ones. The planner also capped a test request for ten enemies at four.

**Recommendation** — Keep the direct formula while there is one playable mode. If more modes need separate schedules, Strategy would let them share the cap and vary the count independently. Practice mode exists only in this experiment. The comparison tested behavior and the code needed for a change. It did not benchmark speed.

### Decisions and AI assistance

- **Player decision.** Adding opponents one at a time made waves longer without making them feel harder. After playtesting, the owner asked for simultaneous enemies and confirmed they appeared together. The cap stays at four for now.
- **Expectation.** Drawing an attack and closing a fist to store it should leave Barrier available. An early playtest exposed an unwanted stroke while the index finger rose.
- **AI contribution and result.** Codex implemented the tracking changes, game and account code, wrote automated checks and ran the comparison. The detector waits for a steady fingertip and suppresses Barrier during drawing. The owner confirmed the gestures stayed distinct and found Heal easier after the V tolerance changed. [Gesture tests](lab/gesture.test.mjs) document examples.
- **Next time.** Write the expected result before adjusting a gesture, then count missed and incorrect spells separately. Verify the assignment against Canvas before choosing a checkpoint. The first proposed checkpoint omitted required accounts.

### Repeat the checks

On December 15, 2026, Node.js 24.24.0 passed 56 gameplay and gesture checks plus 2 design comparisons. Python 3.12.14 passed 9 backend checks plus 1 cross-language journey. Run these from the project root after setup, with Node on PATH.

```powershell
node --test arena/*.test.mjs lab/gesture.test.mjs review/waves.test.mjs
.venv\Scripts\python.exe -B -m unittest webapp.test_webapp review.test_journey
```

## Peer review pending

[Classmate task and issue template](review/peer-check.md) · [GitHub issues](https://github.com/timothyson39-wq/magic-hand/issues)

The two live research links were followed in both directions. The classmate task, issue, response and retry remain open. Owner playtests and automated checks are recorded separately.
