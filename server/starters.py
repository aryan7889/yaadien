"""Who can start conversations. Everyone with a join link can join, but each new conversation may use Sarvam credits, so starting one
needs an invitation from an owner of the app. The first person of an empty app becomes its owner. On a server that strangers can reach,
START_CODE is set, and only whoever opens /start#<that code> can be the first. With ANYONE_CAN_START=yes nobody else needs an invitation:
for a public test. Whoever starts like that is a visitor, and server/limits.py limits what visitors use."""
import hashlib
import hmac
import os
import secrets
import time

from server import login

LASTS = 7 * 24 * 3600  # an invitation that nobody used ends after this


def _hash(code):
    return hashlib.sha256(code.encode()).hexdigest()


def can_start(con, person_id):
    return con.execute("SELECT 1 FROM starters WHERE person_id = ?", (person_id,)).fetchone() is not None


def is_owner(con, device):
    """An owner on their own device. On a computer that several people use they must also be logged in now."""
    return bool(device) and con.execute("SELECT 1 FROM starters WHERE person_id = ? AND owner", (device["person_id"],)).fetchone() is not None \
        and login.needs(con, device, device["person_id"], "memory") != "password"


def nobody_yet(con):
    return con.execute("SELECT 1 FROM people WHERE id = created_by").fetchone() is None


def without_owner(con):
    """An app from before there were invitations, until someone becomes its owner. See server/__main__.py."""
    return not nobody_yet(con) and con.execute("SELECT 1 FROM starters WHERE owner").fetchone() is None


def anyone():
    return os.environ.get("ANYONE_CAN_START", "").strip().lower() in ("yes", "true", "1")


def open_door(con):
    """True when the next new person needs no invitation: anyone may start, or the app is empty and not on a public server."""
    return not os.environ.get("START_CODE") if nobody_yet(con) else anyone()


def may_begin(con, code, stopped=False):
    """stopped: the owner stopped this person, so only an invitation lets them start again. "" for no, else what this person becomes: "owner", "starter" (invited)
    or "visitor". It uses the invitation up."""
    if nobody_yet(con):
        wanted = os.environ.get("START_CODE", "")
        return "owner" if hmac.compare_digest(code.encode() if wanted else b"", wanted.encode()) else ""
    used = con.execute("DELETE FROM start_links WHERE token_hash = ? AND made_at > ?", (_hash(code), time.time() - LASTS)).rowcount
    return "starter" if used else "visitor" if anyone() and not stopped else ""


def add(con, person_id, role):
    con.execute("INSERT INTO starters (person_id, owner) VALUES (?, ?) ON CONFLICT DO UPDATE SET owner = MAX(owner, excluded.owner)",
                (person_id, int(role == "owner")))
    if role == "visitor":
        con.execute("INSERT OR IGNORE INTO visitors VALUES (?)", (person_id,))
    else:
        con.execute("DELETE FROM visitors WHERE person_id = ?", (person_id,))


def invite(con, name):
    """The code can be read only now; afterwards only its hash exists."""
    code = secrets.token_urlsafe(24)
    con.execute("INSERT INTO start_links (id, token_hash, name, made_at) VALUES (?, ?, ?, ?)", (secrets.token_hex(8), _hash(code), name, time.time()))
    return code


def waiting(con):
    con.execute("DELETE FROM start_links WHERE made_at <= ?", (time.time() - LASTS,))
    return [dict(r) for r in con.execute("SELECT id, name FROM start_links ORDER BY made_at")]


def cancel(con, link_id):
    return con.execute("DELETE FROM start_links WHERE id = ?", (link_id,)).rowcount > 0


def stop(con, person_id):
    """They start nothing new and add nobody. What they already have stays. An owner cannot be stopped."""
    return con.execute("DELETE FROM starters WHERE person_id = ? AND NOT owner", (person_id,)).rowcount > 0
