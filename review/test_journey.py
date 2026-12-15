"""Exercise the game-to-account boundary without a webcam or a real account."""
import json
import subprocess
from pathlib import Path

from webapp import test_webapp


class ReviewJourney(test_webapp.AccountTestCase):
    def test_mixed_wave_pickups_save_separately_from_defeats(self):
        owner = self.register("MixedWavePlayer")
        fixture = Path(__file__).resolve().parents[1] / "arena" / "mixed-round.fixture.mjs"
        result = subprocess.run(
            ["node", str(fixture)], capture_output=True, text=True, check=True, timeout=15,
        )
        payload = json.loads(result.stdout)
        self.assertEqual([payload[k] for k in ("score", "wave", "defeated")], [51, 11, 31])
        self.assertEqual(self.save(owner, payload).status_code, 201)
        self.assertEqual(self.save(owner, payload).status_code, 200)
        history = owner.get("/history").get_data(as_text=True)
        self.assertEqual(history.count("<td>51</td><td>11</td><td>31</td>"), 1)

    def test_round_saved_once_private_after_logout_and_return(self):
        owner = self.register("ReviewPlayer")

        def logout():
            response = owner.post("/logout", data={"csrf": self.csrf(owner)})
            self.assertEqual(response.location, "/login")
            self.assertEqual(owner.get("/history").location, "/login")

        logout()
        self.assertEqual(self.credentials(owner, "/login", "ReviewPlayer").location, "/history")
        with owner.get("/arena/") as response:
            self.assertEqual(response.status_code, 200)
        result = subprocess.run(
            ["node", str(Path(__file__).with_name("round.mjs"))],
            capture_output=True, text=True, check=True, timeout=15,
        )
        payload = json.loads(result.stdout)
        self.assertEqual([payload[k] for k in ("score", "wave", "defeated")], [1, 2, 1])
        self.assertGreater(payload["combatMs"], 0)
        self.assertEqual(self.save(owner, payload).status_code, 201)
        self.assertEqual(self.save(owner, payload).status_code, 200)
        row = "<td>1</td><td>2</td><td>1</td>"
        self.assertEqual(owner.get("/history").get_data(as_text=True).count(row), 1)
        logout()
        other = self.register("OtherPlayer")
        self.assertIn("No completed runs yet", other.get("/history").get_data(as_text=True))
        self.assertEqual(self.credentials(owner, "/login", "ReviewPlayer").location, "/history")
        self.assertEqual(owner.get("/history").get_data(as_text=True).count(row), 1)
        logout()
