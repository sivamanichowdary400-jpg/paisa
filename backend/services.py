import datetime as dt
from decimal import Decimal, InvalidOperation
import jwt
from mysql.connector import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

CATEGORIES = {
    "expense": ["Food", "Rent", "Transport", "Bills", "Shopping", "Health", "Education", "Fun", "Other"],
    "income": ["Salary", "Freelance", "Interest", "Gift", "Other"],
}


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def money(value):
    try:
        amount = Decimal(str(value))
        if not amount.is_finite() or not 0 < amount < Decimal("10000000000"):
            raise ValueError
        return amount.quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError):
        raise ApiError("Enter an amount greater than 0")


class Service:
    def __init__(self, db):
        self.db = db


class AuthService(Service):
    def __init__(self, db, secret):
        super().__init__(db)
        self.secret = secret

    def _session(self, user_id, name):
        exp = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=1)
        token = jwt.encode({"sub": str(user_id), "exp": exp}, self.secret, algorithm="HS256")
        return {"token": token, "name": name}

    def register(self, data):
        name, email, pw = (str(data.get(k, "")).strip() for k in ("name", "email", "password"))
        if not name or len(name) > 80 or "@" not in email or len(email) > 120 or len(pw) < 8:
            raise ApiError("Enter a name, a valid email and a password of 8+ characters")
        try:
            uid, _ = self.db.execute("INSERT INTO users(name,email,password_hash) VALUES(%s,%s,%s)",
                                     (name, email.lower(), generate_password_hash(pw)))
        except IntegrityError:
            raise ApiError("That email is already registered", 409)
        return self._session(uid, name)

    def login(self, data):
        rows = self.db.query("SELECT * FROM users WHERE email=%s", (str(data.get("email", "")).strip().lower(),))
        if not rows or not check_password_hash(rows[0]["password_hash"], str(data.get("password", "")).strip()):
            raise ApiError("Wrong email or password", 401)
        return self._session(rows[0]["id"], rows[0]["name"])

    def profile(self, uid):
        rows = self.db.query("SELECT name,email,created_at,password_hash FROM users WHERE id=%s", (uid,))
        if not rows:
            raise ApiError("Please log in again", 401)
        return rows[0]

    def rename(self, uid, data):
        name = str(data.get("name", "")).strip()
        if not name or len(name) > 80:
            raise ApiError("Enter a name of up to 80 characters")
        self.db.execute("UPDATE users SET name=%s WHERE id=%s", (name, uid))

    def change_password(self, uid, data):
        old, new = (str(data.get(k, "")).strip() for k in ("current", "new"))
        if not check_password_hash(self.profile(uid)["password_hash"], old):
            raise ApiError("Current password is wrong")
        if len(new) < 8:
            raise ApiError("New password needs 8 or more characters")
        self.db.execute("UPDATE users SET password_hash=%s WHERE id=%s", (generate_password_hash(new), uid))

    def user_id(self, header):
        try:
            return int(jwt.decode(header.removeprefix("Bearer "), self.secret, algorithms=["HS256"])["sub"])
        except jwt.PyJWTError:
            raise ApiError("Please log in again", 401)


class TransactionService(Service):
    def _clean(self, d):
        kind, category = d.get("kind"), d.get("category")
        if kind not in CATEGORIES or category not in CATEGORIES[kind]:
            raise ApiError("Choose a valid type and category")
        try:
            day = dt.date.fromisoformat(d.get("spent_on", ""))
        except (ValueError, TypeError):
            raise ApiError("Choose a valid date")
        return kind, category, money(d.get("amount")), str(d.get("note", ""))[:200], day

    def list(self, uid, month):
        try:
            start = dt.date.fromisoformat(f"{month}-01")
        except ValueError:
            raise ApiError("Month must be YYYY-MM")
        end = (start + dt.timedelta(days=32)).replace(day=1)
        rows = self.db.query("SELECT id,kind,category,amount,note,spent_on FROM transactions "
                             "WHERE user_id=%s AND spent_on>=%s AND spent_on<%s ORDER BY spent_on DESC,id DESC",
                             (uid, start, end))
        for r in rows:
            r["amount"], r["spent_on"] = float(r["amount"]), r["spent_on"].isoformat()
        return rows

    def add(self, uid, data):
        self.db.execute("INSERT INTO transactions(user_id,kind,category,amount,note,spent_on) "
                        "VALUES(%s,%s,%s,%s,%s,%s)", (uid, *self._clean(data)))

    def update(self, uid, tid, data):
        values = self._clean(data)
        if not self.db.query("SELECT id FROM transactions WHERE id=%s AND user_id=%s", (tid, uid)):
            raise ApiError("Entry not found", 404)
        self.db.execute("UPDATE transactions SET kind=%s,category=%s,amount=%s,note=%s,spent_on=%s "
                        "WHERE id=%s AND user_id=%s", (*values, tid, uid))

    def delete(self, uid, tid):
        if not self.db.execute("DELETE FROM transactions WHERE id=%s AND user_id=%s", (tid, uid))[1]:
            raise ApiError("Entry not found", 404)


class BudgetService(Service):
    def list(self, uid):
        rows = self.db.query("SELECT category,amount FROM budgets WHERE user_id=%s", (uid,))
        return {r["category"]: float(r["amount"]) for r in rows}

    def save(self, uid, data):
        category = data.get("category")
        if category not in CATEGORIES["expense"]:
            raise ApiError("Choose an expense category")
        if str(data.get("amount")) == "0":
            self.db.execute("DELETE FROM budgets WHERE user_id=%s AND category=%s", (uid, category))
        else:
            self.db.execute("REPLACE INTO budgets VALUES(%s,%s,%s)", (uid, category, money(data.get("amount"))))


class GoalService(Service):
    """Savings goals and the single emergency fund."""

    def list(self, uid):
        rows = self.db.query("SELECT id,kind,name,target,saved,due FROM goals WHERE user_id=%s ORDER BY id", (uid,))
        for r in rows:
            r["target"], r["saved"] = float(r["target"]), float(r["saved"])
            r["due"] = r["due"] and r["due"].isoformat()
        return rows

    def save(self, uid, data, gid=None):
        name, kind = str(data.get("name", "")).strip(), data.get("kind")
        if not name or len(name) > 80 or kind not in ("goal", "emergency"):
            raise ApiError("Enter a goal name")
        raw = data.get("saved")
        try:
            due = dt.date.fromisoformat(data["due"]) if data.get("due") else None
        except (ValueError, TypeError):
            raise ApiError("Choose a valid target date")
        values = (name, money(data.get("target")), 0 if raw in (None, "", 0, "0") else money(raw), due)
        if gid:
            if not self.db.query("SELECT id FROM goals WHERE id=%s AND user_id=%s", (gid, uid)):
                raise ApiError("Goal not found", 404)
            self.db.execute("UPDATE goals SET name=%s,target=%s,saved=%s,due=%s WHERE id=%s AND user_id=%s", (*values, gid, uid))
            return
        if kind == "emergency" and any(g["kind"] == kind for g in self.list(uid)):
            raise ApiError("You already have an emergency fund", 409)
        self.db.execute("INSERT INTO goals(user_id,kind,name,target,saved,due) VALUES(%s,%s,%s,%s,%s,%s)", (uid, kind, *values))

    def delete(self, uid, gid):
        if not self.db.execute("DELETE FROM goals WHERE id=%s AND user_id=%s", (gid, uid))[1]:
            raise ApiError("Goal not found", 404)
