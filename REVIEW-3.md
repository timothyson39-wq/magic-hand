# Integrated Build

**Magic Hand · Creative Project Review 3 · December 15, 2026**

[Creative research](https://timothyson39-wq.github.io/magic-hand/) · [Career research](https://timothyson39-wq.github.io/career-research/) · [Repository](https://github.com/timothyson39-wq/magic-hand/tree/progress) · [Run the app](#run-the-app) · [Saved-run test](review/test_journey.py)

**Can a player find the same score after signing back in?** Yes. In the automated round, the player defeated one enemy, collected one coin and reached wave 2. The server received the result twice. After signing back in, the player saw exactly one matching row. A different account saw an empty history.

## Changed

Since [Review 2](REVIEW-2.md), players can change their name and password, face several enemies at once and choose from five stored spell slots. These changes make the history more useful. For example, a player can finish a fight and miss a coin, so the game records score and defeats separately. A longer simulated run ended on wave 11 with 51 points and 31 defeats.

The [server](webapp/__init__.py) uses the signed-in account's ID to save and retrieve runs in SQLite. The username doubles as the display name in the history heading. Changing it changes the login name and keeps the same account ID and scores. The game sends a run ID with the result so a retry can reuse the original record. Camera frames and hand movements stay in the browser.

## Run the app

The research sites are public. The playable account demo runs locally so a reviewer can create disposable accounts and inspect the results on one server. Use the **progress** branch, Python 3.12, Chrome with WebGL and an internet connection for dependencies. From the repository root in PowerShell run

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -B -m flask --app webapp run --port 4175
```

1. Open [Sign in](http://127.0.0.1:4175/login), create a test account and select **Play Magic Hand**. Choose **Enter arena**. A webcam is optional for this check.
2. Let the round end and wait for the save confirmation. Even zero points counts. For a scoring run, enable the webcam, hold a fist, extend the index finger and pause. Draw an L down and right, close the fist, aim and press **E** to cast Fireball. Collect the coin and press **N** for the next wave.
3. Open [Private run history](http://127.0.0.1:4175/history) and note the score and wave. In **Account settings**, change the username and password. Sign out, then sign in with the new credentials on the same server. Look for the same result under the new name.

## Checked

| Scenario | Observed result | Evidence |
| --- | --- | --- |
| Wrong password | Sign-in returned HTTP 401. The correct password worked. | [Login checks](webapp/test_webapp.py) |
| Second account | The second player saw an empty history. The original player could still retrieve the saved run. | [Return visit](review/test_journey.py) |
| Expired session | Advancing the test clock past the cookie lifetime caused a save to return 401 and history to redirect to sign-in. After login, only the earlier run appeared. | [Expiry test](review/test_expiry.py) |
| Repeated save | The first request returned 201 and the retry returned 200. Only one matching row appeared. | [Mixed-wave round](review/test_journey.py) |
| Account changes | Renaming preserved history. Changing the password invalidated another session. The old password failed and the new one worked. | [Settings checks](webapp/test_webapp.py) |

**Automated results** — 123 JavaScript checks and 13 Python checks passed. The journey tests use simulated gameplay, Flask's test client and temporary databases. They bypass webcam input and browser networking. To repeat them after setup, use Node.js 24 and run

```powershell
node --test arena/*.test.mjs lab/gesture.test.mjs review/waves.test.mjs
.venv\Scripts\python.exe -B -m unittest webapp.test_webapp review.test_journey review.test_expiry
```

**Playtest results** — I created an account, signed in, played a round and saw it in history. In later sessions I confirmed that Lightning chained between enemies, Barrier blocked a mage projectile and jumping avoided a knight's slam. I also found that Leap felt redundant when I couldn't combine it with a jump. The updated build lets me jump with Space and cast a stored Leap with E in midair.

## AI and design experiment

I wanted to know whether adding more enemies required a more complex way to plan waves. Codex implemented the game and tests, including a [comparison of two wave planners](review/waves.test.mjs). I directed the changes and playtested the results.

The direct formula and a replaceable Strategy function both matched the game for eight waves, with enemy counts of **1, 2, 2, 3, 3, 4, 4, 4**. A trial practice mode needed an extra condition in the direct version or a separate function in the Strategy version. I kept the direct formula because the game has one mode. The bigger difference in play came from spawning enemies together. When they arrived one at a time, the higher count just made the wave longer.

## Next

Repeat the rename and password walkthrough in Chrome with two accounts. Then try the revised upside-down V for Leap and check that it gives one extra boost after a jump. Record missed gestures separately from draws that trigger the wrong spell. The latest control changes still need a webcam retest.
