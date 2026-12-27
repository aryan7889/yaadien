"""The login. A private link says who someone is; they must also know their own password, because a link can be forwarded.
A person chooses it when they first open their link. It counts for every conversation and board of the same host, who saved them and
is therefore the one who may reset it. Someone who joined before there were logins chooses one on the device they joined with."""
import hashlib
import hmac
import secrets
import time

SHORTEST = 8
LASTS = 12 * 3600   # on work boards a login ends this long after the person last used one
TRUSTED = 90 * 24 * 3600  # everywhere else it lasts longer: this is for families, on their own phones
TRIES = 5           # wrong passwords before a pause, which doubles each time after that
PAUSE = 60

# In a query with device_members d, members m and conversations c: true unless a login is missing.
OPEN = """EXISTS (SELECT 1 FROM logins_open o WHERE o.device_id = d.device_id AND o.person_id = m.person_id
             AND CASE c.type WHEN 'work' THEN o.ends_at ELSE o.stays_until END > unixepoch())"""


def _hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2 ** 14, r=8, p=1)


def is_open(con, device, person_id, kind):
    """kind: the type of the conversation or board."""
    until = "ends_at" if kind == "work" else "stays_until"
    return bool(device) and con.execute(f"SELECT 1 FROM logins_open WHERE device_id = ? AND person_id = ? AND {until} > unixepoch()",
                                        (device["id"], person_id)).fetchone() is not None


def has_password(con, person_id):
    return con.execute("SELECT 1 FROM logins WHERE person_id = ?", (person_id,)).fetchone() is not None


def state(con, person_id):
    """What someone does on a device that they joined with: give their password, choose one, or, after a reset, open their new link.
    Without the last, anyone at an old device could choose the new password."""
    if has_password(con, person_id):
        return "password"
    return "link" if con.execute("SELECT 1 FROM login_resets WHERE person_id = ?", (person_id,)).fetchone() else "new"


def needs(con, device, person_id, kind):
    """What my own new conversation of this kind needs from me: "new", "password", or "open" for nothing."""
    return "new" if not has_password(con, person_id) else "open" if is_open(con, device, person_id, kind) else "password"


def enter(con, device_id, person_id, password):
    """Logs this device in and returns "", or says why not. The first password someone gives becomes theirs."""
    now = time.time()
    row = con.execute("SELECT * FROM logins WHERE person_id = ?", (person_id,)).fetchone()
    if row and row["wait_until"] > now:
        return "Too many wrong passwords. Wait a little, then try again."
    if not row:
        if len(password) < SHORTEST:
            return f"Choose a password with at least {SHORTEST} characters."
        salt = secrets.token_bytes(16)
        con.execute("INSERT INTO logins (person_id, salt, hash) VALUES (?, ?, ?)", (person_id, salt, _hash(password, salt)))
    elif not hmac.compare_digest(_hash(password, row["salt"]), row["hash"]):
        wrong = row["wrong"] + 1
        wait = now + PAUSE * 2 ** min(wrong - TRIES, 6) if wrong >= TRIES else 0
        con.execute("UPDATE logins SET wrong = ?, wait_until = ? WHERE person_id = ?", (wrong, wait, person_id))
        return "That password is not right."
    con.execute("UPDATE logins SET wrong = 0, wait_until = 0 WHERE person_id = ?", (person_id,))
    con.execute("DELETE FROM login_resets WHERE person_id = ?", (person_id,))
    # On a device that several people use, those of one host take turns, and only one person at all is logged in to work boards.
    con.execute("""DELETE FROM logins_open WHERE device_id = ? AND person_id IN
                   (SELECT id FROM people WHERE created_by = (SELECT created_by FROM people WHERE id = ?))""", (device_id, person_id))
    con.execute("UPDATE logins_open SET ends_at = 0 WHERE device_id = ?", (device_id,))
    con.execute("INSERT INTO logins_open (device_id, person_id, ends_at, stays_until) VALUES (?, ?, ?, ?)",
                (device_id, person_id, now + LASTS, now + TRUSTED))
    return ""


def stay(con, device, person_id, kind):
    """Using the app keeps the login open. Only a work board does so for work boards: a family board must not bring that login back."""
    for column, lasts in (("stays_until", TRUSTED), *([("ends_at", LASTS)] if kind == "work" else [])):
        con.execute(f"UPDATE logins_open SET {column} = unixepoch() + ? WHERE device_id = ? AND person_id = ? AND {column} < unixepoch() + ?",
                    (lasts, device["id"], person_id, lasts - 600))


def leave(con, device_id):
    con.execute("DELETE FROM logins_open WHERE device_id = ?", (device_id,))


def forget(con, person_id):
    """They choose a new password with their next link. Every login and every older link of theirs stops working first."""
    con.execute("DELETE FROM logins WHERE person_id = ?", (person_id,))
    con.execute("DELETE FROM logins_open WHERE person_id = ?", (person_id,))
    con.execute("INSERT OR IGNORE INTO login_resets VALUES (?)", (person_id,))
    con.execute("UPDATE members SET join_token_hash = NULL WHERE person_id = ?", (person_id,))
