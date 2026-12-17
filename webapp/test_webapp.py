import re
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from uuid import uuid4
from urllib.parse import urljoin

from webapp import create_app


class AccountTestCase(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.database = str(Path(folder.name) / "runs.sqlite3")
        self.app = create_app({"TESTING": True, "DATABASE": self.database})

    def credentials(self, client, route, username, password="test-only-strong-password"):
        page = client.get(route).get_data(as_text=True)
        csrf = re.search(r'name="csrf" value="([^"]+)"', page)[1]
        return client.post(route, data={"username": username, "password": password, "csrf": csrf})

    def register(self, username):
        client = self.app.test_client()
        self.assertEqual(self.credentials(client, "/register", username).status_code, 302)
        return client

    def csrf(self, client):
        return client.get("/api/session").json["csrf"]

    def sample_run(self, score=9, wave=10):
        return {"runId": str(uuid4()), "score": score, "wave": wave, "defeated": 9, "combatMs": 74000}

    def save(self, client, data):
        return client.post("/api/runs", json=data, headers={"X-CSRF-Token": self.csrf(client)})


class RunHistoryTests(AccountTestCase):
    def test_sign_in_duplicate_username_and_password_hash(self):
        self.register("Aster")
        another_browser = self.app.test_client()
        self.assertEqual(self.credentials(another_browser, "/register", "aster").status_code, 409)
        self.assertEqual(self.credentials(another_browser, "/login", "Aster", "wrong").status_code, 401)
        self.assertEqual(self.credentials(another_browser, "/login", "aster").status_code, 302)
        with closing(sqlite3.connect(self.database)) as db:
            value = db.execute("SELECT password_hash FROM accounts").fetchone()[0]
        self.assertNotEqual(value, "test-only-strong-password")

    def test_history_requires_login_and_is_private(self):
        self.assertEqual(self.app.test_client().get("/history").location, "/login")
        owner = self.register("Aster")
        second_player = self.register("Briar")
        self.assertEqual(self.save(owner, self.sample_run()).status_code, 201)
        self.assertIn("74.0 s", owner.get("/history").get_data(as_text=True))
        second_history = second_player.get("/history").get_data(as_text=True)
        self.assertIn("No completed runs yet", second_history)
        self.assertNotIn("74.0 s", second_history)
        self.assertEqual(owner.post("/logout", data={"csrf": self.csrf(owner)}).status_code, 302)
        self.assertEqual(owner.get("/history").location, "/login")

    def test_retry_is_idempotent_and_runs_survive_a_restart(self):
        owner = self.register("Aster")
        first = self.sample_run()
        self.assertEqual(self.save(owner, first).status_code, 201)
        self.assertEqual(self.save(owner, first).status_code, 200)
        self.assertEqual(self.save(owner, self.sample_run(score=11, wave=12)).status_code, 201)
        other = self.register("Briar")
        self.assertEqual(self.save(other, first).status_code, 201)

        resumed = create_app({"TESTING": True, "DATABASE": self.database}).test_client()
        self.assertEqual(self.credentials(resumed, "/login", "Aster").status_code, 302)
        history = resumed.get("/history").get_data(as_text=True)
        self.assertIn("<dd>11</dd>", history)
        self.assertIn("<dd>12</dd>", history)
        self.assertLess(history.index("<td>11</td>"), history.index("<td>9</td>"))
        self.assertEqual(history.count("<td>9</td><td>10</td>"), 1)

    def test_api_rejects_guests_csrf_and_owner_overrides(self):
        row = self.sample_run()
        self.assertEqual(self.app.test_client().post("/api/runs", json=row).status_code, 401)
        client = self.register("Aster")
        self.assertEqual(client.post("/api/runs", json=row).status_code, 403)
        self.assertEqual(self.save(client, {**row, "account_id": 2}).status_code, 400)
        self.assertEqual(self.save(client, {**row, "wave": True}).status_code, 400)

    def test_arena_and_lab_module_graphs_are_served(self):
        client = self.app.test_client()
        pending = ["/arena/arena.mjs", "/lab/lab.mjs", "/hand-worker.mjs", "/lab/hand-worker.mjs"]
        visited = set()
        while pending:
            path = pending.pop()
            if path in visited:
                continue
            visited.add(path)
            with client.get(path) as response:
                self.assertEqual(response.status_code, 200, path)
                self.assertIn("javascript", response.mimetype, path)
                source = response.get_data(as_text=True)
            for module in re.findall(r"""from\s+['"](\.[^'"]+\.mjs)['"]""", source):
                pending.append(urljoin(path, module))
        self.assertIn("/arena/magic.mjs", visited)
        self.assertIn("/arena/pacing.mjs", visited)
        self.assertIn("/arena/field.mjs", visited)
        self.assertIn("/arena/sound.mjs", visited)
        self.assertIn("/gesture.mjs", visited)
        self.assertIn("/lab/gesture.mjs", visited)

    def test_guest_export_keeps_the_worker_and_excludes_accounts(self):
        from review.export_guest import export_guest
        from webapp import ARENA_FILES, SHARED_FILES
        with tempfile.TemporaryDirectory() as directory:
            dest = Path(directory)
            export_guest(dest)
            files = {p.relative_to(dest).as_posix() for p in dest.rglob("*") if p.is_file()}
            self.assertEqual(files, SHARED_FILES | {"arena/" + name for name in ARENA_FILES | {"index.html"}})
            self.assertIn("hand-worker.mjs", files)
            entry = (dest / "arena/index.html").read_text(encoding="utf-8")
            self.assertIn("data-guest", entry)
            for path in ("../", "../../", "https://timothyson39-wq.github.io/career-research/"):
                self.assertIn(f'href="{path}"', entry)

    def test_game_assets_and_private_files(self):
        browser = self.app.test_client()
        for path in ("/arena/", "/arena/arena.mjs", "/arena/field.mjs", "/arena/run-history.mjs", "/lab/", "/lab/rune-trail.mjs", "/gesture.mjs"):
            with browser.get(path) as response:
                self.assertEqual(response.status_code, 200, path)
        self.assertEqual(browser.get("/arena/fireball.test.mjs").status_code, 404)
        self.assertEqual(browser.get("/instance/magic-hand.sqlite3").status_code, 404)

    def update_settings(self, browser, **fields):
        return browser.post("/settings", data={"csrf": self.csrf(browser), **fields})

    def test_display_name_changes_only_my_history_heading_and_preserves_login(self):
        owner = self.register("Aster")
        other = self.register("Briar")
        self.assertEqual(self.save(owner, self.sample_run()).status_code, 201)
        for invalid in ("  ", "A" * 41, "A\nB"):
            self.assertEqual(self.update_settings(owner, action="display_name", display_name=invalid).status_code, 400)
        response = self.update_settings(owner, action="display_name", display_name=" Blue & Gold ", account_id="2")
        self.assertEqual(response.location, "/settings")
        self.assertIn("Briar’s run history", other.get("/history").get_data(as_text=True))
        owner.post("/logout", data={"csrf": self.csrf(owner)})
        self.assertEqual(self.credentials(owner, "/login", "Aster").location, "/history")
        history = owner.get("/history").get_data(as_text=True)
        self.assertIn("Blue &amp; Gold’s run history", history)
        self.assertIn("74.0 s", history)

    def test_username_change_keeps_run_history_and_updates_sign_in(self):
        owner = self.register("Aster")
        other = self.register("Briar")
        self.assertEqual(self.save(owner, self.sample_run()).status_code, 201)
        self.assertEqual(self.update_settings(owner, action="username", username="BRIAR").status_code, 409)
        self.assertEqual(self.update_settings(owner, action="username", username="invalid name").status_code, 400)
        self.assertEqual(
            self.update_settings(owner, action="username", username="Aster2", account_id="2").status_code, 302
        )
        self.assertIn('value="Aster2"', owner.get("/settings").get_data(as_text=True))
        self.assertIn('value="Briar"', other.get("/settings").get_data(as_text=True))
        owner.post("/logout", data={"csrf": self.csrf(owner)})
        self.assertEqual(self.credentials(owner, "/login", "Aster").status_code, 401)
        self.assertEqual(self.credentials(owner, "/login", "Aster2").status_code, 302)
        self.assertIn("74.0 s", owner.get("/history").get_data(as_text=True))

    def test_password_change_requires_current_password_and_expires_old_sessions(self):
        owner = self.register("Aster")
        other_session = self.app.test_client()
        self.assertEqual(self.credentials(other_session, "/login", "Aster").status_code, 302)
        self.assertEqual(self.save(owner, self.sample_run()).status_code, 201)
        old_token = self.csrf(owner)
        new_password = "another-test-only-password"
        self.assertEqual(self.update_settings(
            owner, action="password", current_password="incorrect", new_password=new_password
        ).status_code, 400)
        self.assertEqual(self.update_settings(
            owner, action="password", current_password="test-only-strong-password", new_password="short"
        ).status_code, 400)
        self.assertEqual(self.update_settings(
            owner, action="password", current_password="test-only-strong-password", new_password=new_password
        ).status_code, 302)
        self.assertNotEqual(self.csrf(owner), old_token)
        self.assertEqual(other_session.get("/history").location, "/login")
        self.assertEqual(other_session.post("/api/runs", json=self.sample_run()).status_code, 401)
        self.assertEqual(self.credentials(other_session, "/login", "Aster").status_code, 401)
        self.assertEqual(self.credentials(other_session, "/login", "Aster", new_password).status_code, 302)
        self.assertIn("74.0 s", other_session.get("/history").get_data(as_text=True))

    def test_settings_require_an_account_and_csrf(self):
        guest = self.app.test_client()
        self.assertEqual(guest.get("/settings").location, "/login")
        self.assertEqual(guest.post("/settings", data={"action": "username", "username": "Other"}).location, "/login")
        owner = self.register("Aster")
        self.assertEqual(owner.post("/settings", data={"action": "username", "username": "Other"}).status_code, 400)
        self.assertIn('value="Aster"', owner.get("/settings").get_data(as_text=True))

    def test_existing_database_is_upgraded_without_losing_runs(self):
        owner = self.register("Aster")
        self.assertEqual(self.save(owner, self.sample_run()).status_code, 201)
        with closing(sqlite3.connect(self.database)) as connection:
            connection.execute("ALTER TABLE accounts DROP COLUMN auth_version")
            connection.execute("ALTER TABLE accounts DROP COLUMN display_name")

        migrated = create_app({"TESTING": True, "DATABASE": self.database}).test_client()
        self.assertEqual(self.credentials(migrated, "/login", "Aster").status_code, 302)
        self.assertEqual(migrated.get("/settings").status_code, 200)
        self.assertIn("74.0 s", migrated.get("/history").get_data(as_text=True))


if __name__ == "__main__":
    unittest.main()
