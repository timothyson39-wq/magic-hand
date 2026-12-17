import os
import re
import secrets
import sqlite3
from pathlib import Path
from uuid import UUID

from flask import (
    Flask, abort, flash, g, jsonify, redirect, render_template, request,
    send_from_directory, session, url_for,
)
from werkzeug.security import check_password_hash, generate_password_hash


ROOT = Path(__file__).resolve().parent.parent
USERNAME = re.compile(r"[A-Za-z0-9_]{3,32}")
ARENA_FILES = {
    "arena.mjs", "styles.css", "movement.mjs", "swordsman.mjs", "field.mjs", "sound.mjs", "pacing.mjs", "magic.mjs",
    "swordsman-model.mjs", "fireball.mjs", "survival.mjs", "run-history.mjs",
}
SHARED_FILES = {"gesture.mjs", "hand-camera.mjs", "hand-worker.mjs", "rune-trail.mjs"}
LAB_FILES = SHARED_FILES | {"lab.mjs", "styles.css"}
RUN_FIELDS = ("score", "wave", "defeated", "combatMs")


def create_app(config=None):
    app = Flask(__name__, instance_path=str(ROOT / "instance"))
    app.config.from_mapping(
        DATABASE=os.environ.get("MAGIC_HAND_DATABASE") or str(Path(app.instance_path) / "magic-hand.sqlite3"),
        SECRET_KEY=os.environ.get("MAGIC_HAND_SECRET") or secrets.token_bytes(32),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.environ.get("MAGIC_HAND_HTTPS") == "1",
        MAX_CONTENT_LENGTH=16 * 1024,
    )
    if config:
        app.config.update(config)

    def db():
        if "db" not in g:
            g.db = sqlite3.connect(app.config["DATABASE"], timeout=5)
            g.db.row_factory = sqlite3.Row
            g.db.execute("PRAGMA foreign_keys = ON")
        return g.db

    @app.teardown_appcontext
    def close_db(_error):
        connection = g.pop("db", None)
        if connection is not None:
            connection.close()

    Path(app.config["DATABASE"]).parent.mkdir(parents=True, exist_ok=True)
    with app.app_context():
        connection = db()
        connection.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
        with connection:
            connection.execute("BEGIN IMMEDIATE")
            columns = {row["name"] for row in connection.execute("PRAGMA table_info(accounts)")}
            if "display_name" not in columns:
                connection.execute("ALTER TABLE accounts ADD COLUMN display_name TEXT")
            if "auth_version" not in columns:
                connection.execute("ALTER TABLE accounts ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0")

    @app.after_request
    def response_headers(response):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    def csrf_token():
        if "csrf" not in session:
            session["csrf"] = secrets.token_urlsafe(32)
        return session["csrf"]

    def valid_csrf(provided):
        expected = session.get("csrf")
        return bool(expected and provided and secrets.compare_digest(expected.encode(), provided.encode()))

    def current_account():
        user_id = session.get("user_id")
        if user_id is None:
            return None
        row = db().execute(
            "SELECT id, username, display_name, password_hash, auth_version FROM accounts WHERE id = ?", (user_id,)
        ).fetchone()
        if not row or row["auth_version"] != session.get("auth_version", 0):
            session.clear()
            return None
        return row

    def start_session(user_id, auth_version=0):
        session.clear()
        session["user_id"] = user_id
        session["auth_version"] = auth_version
        csrf_token()

    @app.get("/")
    def home():
        return redirect(url_for("arena"))

    @app.get("/arena/")
    def arena():
        return send_from_directory(ROOT / "arena", "index.html")

    @app.get("/arena/<filename>")
    def arena_asset(filename):
        if filename not in ARENA_FILES:
            abort(404)
        return send_from_directory(ROOT / "arena", filename)

    @app.get("/lab/")
    def lab():
        return send_from_directory(ROOT / "lab", "index.html")

    @app.get("/lab/<filename>")
    def lab_asset(filename):
        if filename not in LAB_FILES:
            abort(404)
        return send_from_directory(ROOT / "lab", filename)

    @app.get("/<filename>.mjs")
    def shared_asset(filename):
        module = filename + ".mjs"
        if module not in SHARED_FILES:
            abort(404)
        return send_from_directory(ROOT / "lab", module)

    @app.get("/account.css")
    def account_styles():
        return send_from_directory(Path(__file__).parent, "account.css")

    @app.route("/register", methods=["GET", "POST"])
    @app.route("/login", methods=["GET", "POST"])
    def account():
        if current_account():
            return redirect(url_for("history"))
        registering = request.path == "/register"
        username = ""
        error = ""
        status = 200
        if request.method == "POST":
            if not valid_csrf(request.form.get("csrf")):
                abort(400, "Reload the page and try again.")
            username = request.form.get("username", "").strip()
            password = request.form.get("password", "")
            if registering:
                if not USERNAME.fullmatch(username) or not 8 <= len(password) <= 128:
                    error = "Use 3–32 letters, numbers, or underscores and a password of 8–128 characters."
                    status = 400
                else:
                    try:
                        connection = db()
                        with connection:
                            user_id = connection.execute(
                                "INSERT INTO accounts (username, password_hash) VALUES (?, ?)",
                                (username, generate_password_hash(password)),
                            ).lastrowid
                    except sqlite3.IntegrityError:
                        error = "That username is already in use."
                        status = 409
                    else:
                        start_session(user_id)
                        return redirect(url_for("history"))
            else:
                row = db().execute(
                    "SELECT id, password_hash, auth_version FROM accounts WHERE username = ?", (username,)
                ).fetchone()
                if row and len(password) <= 128 and check_password_hash(row["password_hash"], password):
                    start_session(row["id"], row["auth_version"])
                    return redirect(url_for("history"))
                error = "Username or password was incorrect."
                status = 401
        return render_template(
            "account.html", registering=registering, csrf=csrf_token(), username=username, error=error
        ), status

    @app.post("/logout")
    def logout():
        if not valid_csrf(request.form.get("csrf")):
            abort(400, "Reload the page and try again.")
        session.clear()
        return redirect("/login")

    @app.get("/history")
    def history():
        account = current_account()
        if not account:
            return redirect("/login")
        user_id = account["id"]
        best = db().execute(
            "SELECT MAX(score) AS score, MAX(wave) AS wave FROM runs WHERE account_id = ?", (user_id,)
        ).fetchone()
        runs = db().execute(
            """SELECT score, wave, defeated, combat_ms, finished_at FROM runs
               WHERE account_id = ? ORDER BY id DESC""",
            (user_id,),
        ).fetchall()
        return render_template("history.html", display_name=account["display_name"] or account["username"],
                               best=best, runs=runs, csrf=csrf_token())

    @app.route("/settings", methods=["GET", "POST"])
    def settings():
        account = current_account()
        if not account:
            return redirect("/login")

        error = ""
        status = 200
        if request.method == "POST":
            if not valid_csrf(request.form.get("csrf")):
                abort(400, "Reload the page and try again.")
            action = request.form.get("action")
            if action == "display_name":
                name = request.form.get("display_name", "").strip()
                if not name.isprintable() or not 1 <= len(name) <= 40:
                    error = "Use 1–40 visible characters for your display name."
                    status = 400
                else:
                    connection = db()
                    with connection:
                        updated = connection.execute(
                            "UPDATE accounts SET display_name = ? WHERE id = ? AND auth_version = ?",
                            (name, account["id"], account["auth_version"]),
                        ).rowcount
                    if not updated:
                        session.clear()
                        return redirect("/login")
                    flash("Display name updated. Your sign-in username stayed the same.")
                    return redirect(url_for("settings"))
            elif action == "username":
                username = request.form.get("username", "").strip()
                if not USERNAME.fullmatch(username):
                    error = "Use 3–32 letters, numbers, or underscores."
                    status = 400
                else:
                    try:
                        connection = db()
                        with connection:
                            updated = connection.execute(
                                "UPDATE accounts SET username = ? WHERE id = ? AND auth_version = ?",
                                (username, account["id"], account["auth_version"]),
                            ).rowcount
                    except sqlite3.IntegrityError:
                        error = "That username is already in use."
                        status = 409
                    else:
                        if not updated:
                            session.clear()
                            return redirect("/login")
                        flash("Username updated.")
                        return redirect(url_for("settings"))
            elif action == "password":
                current = request.form.get("current_password", "")
                password = request.form.get("new_password", "")
                if len(current) > 128 or not check_password_hash(account["password_hash"], current):
                    error = "Current password is incorrect."
                    status = 400
                elif not 8 <= len(password) <= 128:
                    error = "Use a new password of 8–128 characters."
                    status = 400
                else:
                    connection = db()
                    with connection:
                        updated = connection.execute(
                            """UPDATE accounts SET password_hash = ?, auth_version = auth_version + 1
                               WHERE id = ? AND auth_version = ?""",
                            (generate_password_hash(password), account["id"], account["auth_version"]),
                        ).rowcount
                    if not updated:
                        session.clear()
                        return redirect("/login")
                    start_session(account["id"], account["auth_version"] + 1)
                    flash("Password updated. Other sessions were signed out.")
                    return redirect(url_for("settings"))
            else:
                abort(400, "Choose a display name, username or password update.")
        return render_template("settings.html", username=account["username"],
                               display_name=account["display_name"] or account["username"],
                               csrf=csrf_token(), error=error), status

    @app.get("/api/session")
    def session_info():
        if not current_account():
            return jsonify(signedIn=False)
        return jsonify(signedIn=True, csrf=csrf_token())

    @app.post("/api/runs")
    def save_run():
        account = current_account()
        if not account:
            return jsonify(error="Sign in before starting a saved run."), 401
        user_id = account["id"]
        if not valid_csrf(request.headers.get("X-CSRF-Token")):
            return jsonify(error="Your session changed. Sign in again before starting a new run."), 403

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict) or payload.keys() != {"runId", *RUN_FIELDS}:
            return jsonify(error="Invalid run data."), 400
        try:
            run_id = str(UUID(payload["runId"], version=4))
        except (TypeError, ValueError, AttributeError):
            return jsonify(error="Invalid run ID."), 400
        if run_id != payload["runId"]:
            return jsonify(error="Invalid run ID."), 400
        if any(type(payload[field]) is not int for field in RUN_FIELDS):
            return jsonify(error="Run statistics must be integers."), 400
        score, wave, defeated, combat_ms = (payload[field] for field in RUN_FIELDS)
        if not (
            0 <= score <= 1_000_000
            and 1 <= wave <= 1_000_000
            and 0 <= defeated <= 1_000_000
            and 0 <= combat_ms <= 7 * 24 * 60 * 60 * 1000
        ):
            return jsonify(error="Run statistics are outside the supported range."), 400

        connection = db()
        with connection:
            saved = connection.execute(
                """INSERT INTO runs (account_id, run_id, score, wave, defeated, combat_ms)
                   VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (account_id, run_id) DO NOTHING""",
                (user_id, run_id, score, wave, defeated, combat_ms),
            ).rowcount
        return jsonify(saved=True), 201 if saved else 200

    return app
