import os
from functools import wraps
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from db import Database
from services import CATEGORIES, ApiError, AuthService, BudgetService, GoalService, TransactionService


def create_app():
    load_dotenv()
    secret = os.environ["SECRET_KEY"]
    app = Flask(__name__, static_folder="static", static_url_path="")
    db = Database()
    db.init_schema()
    auth, tx, budgets = AuthService(db, secret), TransactionService(db), BudgetService(db)

    goals = GoalService(db)

    def body():
        data = request.get_json(silent=True)
        return data if isinstance(data, dict) else {}

    def login_required(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            return fn(auth.user_id(request.headers.get("Authorization", "")), *args, **kwargs)
        return wrapper

    @app.errorhandler(ApiError)
    def api_error(e):
        return jsonify(error=str(e)), e.status

    @app.post("/api/register")
    def register():
        return jsonify(auth.register(body())), 201

    @app.post("/api/login")
    def login():
        return jsonify(auth.login(body()))

    @app.get("/api/summary")
    @login_required
    def summary(uid):
        return jsonify(transactions=tx.list(uid, request.args.get("month", "")),
                       budgets=budgets.list(uid), categories=CATEGORIES)

    @app.post("/api/transactions")
    @login_required
    def add(uid):
        tx.add(uid, body())
        return jsonify(ok=True), 201

    @app.route("/api/transactions/<int:tid>", methods=["PUT", "DELETE"])
    @login_required
    def change(uid, tid):
        tx.delete(uid, tid) if request.method == "DELETE" else tx.update(uid, tid, body())
        return jsonify(ok=True)

    @app.put("/api/budgets")
    @login_required
    def save_budget(uid):
        budgets.save(uid, body())
        return jsonify(ok=True)

    @app.route("/api/profile", methods=["GET", "PUT"])
    @login_required
    def profile(uid):
        if request.method == "PUT":
            auth.rename(uid, body())
        u = auth.profile(uid)
        return jsonify(name=u["name"], email=u["email"], joined=u["created_at"].date().isoformat())

    @app.put("/api/password")
    @login_required
    def password(uid):
        auth.change_password(uid, body())
        return jsonify(ok=True)

    @app.route("/api/goals", methods=["GET", "POST"])
    @login_required
    def goals_list(uid):
        if request.method == "POST":
            goals.save(uid, body())
        return jsonify(goals.list(uid))

    @app.route("/api/goals/<int:gid>", methods=["PUT", "DELETE"])
    @login_required
    def goal(uid, gid):
        goals.delete(uid, gid) if request.method == "DELETE" else goals.save(uid, body(), gid)
        return jsonify(goals.list(uid))

    @app.get("/")
    def index():
        return app.send_static_file("index.html")

    return app


if __name__ == "__main__":
    create_app().run(port=5000)
