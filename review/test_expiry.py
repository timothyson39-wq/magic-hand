"""Check a signed session that ages out without a logout or password change."""
from time import time
from unittest.mock import patch

from webapp import test_webapp


class SessionExpiry(test_webapp.AccountTestCase):
    def test_expired_session_cannot_save_or_read_history(self):
        owner = self.register("ReturningPlayer")
        self.assertEqual(self.save(owner, self.sample_run()).status_code, 201)
        token = self.csrf(owner)
        self.assertEqual(owner.get("/history").status_code, 200)

        # Advance only the test clock beyond Flask's signed cookie lifetime.
        future = time() + self.app.permanent_session_lifetime.total_seconds() + 60
        with patch("time.time", return_value=future):
            rejected = owner.post(
                "/api/runs", json=self.sample_run(score=11, wave=12),
                headers={"X-CSRF-Token": token},
            )
            self.assertEqual(rejected.status_code, 401)
            self.assertEqual(owner.get("/history").location, "/login")
            self.assertEqual(self.credentials(owner, "/login", "ReturningPlayer").location, "/history")
            history = owner.get("/history").get_data(as_text=True)
            self.assertIn("<td>9</td><td>10</td>", history)
            self.assertNotIn("<td>11</td><td>12</td>", history)
