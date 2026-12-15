# Improve and Hand Off

**Magic Hand · IS218 Creative Project · Review 4**

[Download the tested game](https://github.com/timothyson39-wq/magic-hand/archive/62c693d62e675119a11fc6beebbb64efef5523cb.zip) · [Source](https://github.com/timothyson39-wq/magic-hand/tree/62c693d62e675119a11fc6beebbb64efef5523cb) · [Passing GitHub Actions run](https://github.com/timothyson39-wq/magic-hand/actions/runs/49667682698) · [Account journey](review/test_journey.py)

## What changed after Review 3

I could turn smoothly with the webcam off. With it on, the same movement stuttered. The arena waited for hand detection before it could draw a new frame. The [tracking change](https://github.com/timothyson39-wq/magic-hand/commit/995a5ab9049cd3704d2d238bd91176b5a8ba9528) moves detection into a browser worker. While it is busy, the game skips incoming frames. Processing every old frame could trigger a defense after the moment to block has passed.

I also separated **display name** from **sign-in username**. In [Review 3](REVIEW-3.md), changing the heading on private history meant changing the next login too. Now a player can rename their profile, leave their login alone and still find the same score. [Profile change and tests](https://github.com/timothyson39-wq/magic-hand/commit/62c693d62e675119a11fc6beebbb64efef5523cb).

## Try the account build

Use desktop Chrome with WebGL, Python 3.12 and an internet connection for the packages and browser libraries. Extract the ZIP and open PowerShell in the folder containing `requirements.txt`. Use the path to your Python 3.12 executable if `python` opens the Microsoft Store.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -B -m flask --app webapp run --port 4175
```

1. Leave the server running. Open [Sign in](http://127.0.0.1:4175/login), create a disposable account and choose **Play Magic Hand**. Enter the arena. A webcam enables spells. A zero-point round is valid without one.
2. Move with WASD. For a scoring run, enable the webcam, start with a fist and hold the index finger still until drawing begins. Trace an L down and right, close the fist, aim and press E. Collect a coin before pressing N for the next wave.
3. Let health reach zero. Wait for confirmation and open **Private run history**. Note the score, wave and finish time. In **Account settings**, edit the display name, then change the password using the current one.
4. Sign out. Reopen [history](http://127.0.0.1:4175/history) and check that sign-in is required. A second new account should have an empty history. Sign back in with the original username and new password. Look for the same row under the new heading.

Use the same server throughout. SQLite stores local accounts and scores in `instance/magic-hand.sqlite3`. Press Ctrl+C to stop the server. Restarting it retains the database and normally requires signing back in.

## Checked

| Check | Result |
| --- | --- |
| Browser test with synthetic video | All 65 submitted frames returned. After warmup, synchronous scans occupied the main thread for 25.6 ms on average. The worker returned results in 27.5 ms on average while the browser could keep drawing. This measures scan timing. Live gameplay FPS remains unmeasured. |
| [Camera lifecycle](arena/camera-lifecycle.test.mjs) | A slow scan could not build a queue. Paused, stale and previous-session results were ignored. Stopping during capture released the bitmap. |
| [Private runs](review/test_journey.py) | A simulated round saved one point at wave 2. Sending the same run twice left one row. A second user saw no runs. The owner signed back in and found the original row. |
| [Account changes](webapp/test_webapp.py) and [expiry](review/test_expiry.py) | A new display name preserved the login and history. Changing the password invalidated the other session. Expired sessions could neither save nor read history. |

Local checks passed, with **127 JavaScript tests and 14 Python tests**. [CI](.github/workflows/checks.yml) repeats both groups on Ubuntu. To reproduce the checks after setup, install Node.js 24 and run

```powershell
node --test arena/*.test.mjs lab/gesture.test.mjs review/waves.test.mjs
.venv\Scripts\python.exe -B -m unittest webapp.test_webapp review.test_journey review.test_expiry
```

## Design and AI assistance

I wanted later waves to put more enemies on screen at once. The [Strategy comparison](review/waves.test.mjs) produced the same counts as the direct formula for eight waves. A separate strategy would help if I shipped a practice mode with different rules. With one mode, the formula was easier to follow. Playing the sequential version showed why the count alone was a weak check. I could still fight each enemy separately.

I chose the controls and tested the feel of the game. Codex implemented the changes and helped write and run checks. One useful distinction came from the webcam experiment. A scan still takes about as long, but moving it off the rendering thread lets the game respond while a scan runs. The automated checks cover timing and stale input. I still need a human comparison of turns, drawing and blocking on the target webcam.

## Peer review and next check

The webcam report came from my own playtest. The [classmate task](review/peer-check.md) is prepared. No classmate issue, role swap or repeat result is documented yet. The next check is to have a classmate find their saved run without coaching, record a problem in [GitHub Issues](https://github.com/timothyson39-wq/magic-hand/issues), then repeat the task after a fix.

[Creative research](https://timothyson39-wq.github.io/magic-hand/) · [Career research](https://timothyson39-wq.github.io/career-research/)
