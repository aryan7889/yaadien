"""What visitors of a public test may use in a day, so that strangers cannot use up the Sarvam credits. A visitor is someone who started
without an invitation (ANYONE_CAN_START). The limits count for everyone in a visitor's conversations, and for nobody else's: the owner,
the people they invited and everyone in their conversations have none. A visitor can come back as someone new, so the total for all
visitors together is what really protects the credits. A day starts at midnight UTC."""
import os
import shutil
import time

from server import db

SECONDS = 120            # one recording
GRACE = 15               # a phone needs a moment to stop
MAX_BYTES = 30 * 1024 * 1024
ROOM = 60 * 1024 * 1024  # visitors stop filling the disk here
# live: seconds of sound whose words are shown while speaking. extra: retries, new designs, translations, comparisons by hand.
EACH = {"recording": 3, "live": 600, "question": 15, "extra": 10, "photo": 10}

TOO_LONG = "This recording is longer than 2 minutes, the most in this public test. Record a shorter one."
PROBLEMS = {"yours": "You have used today’s share of this public test. You can go on tomorrow.",
            "everyone": "Today’s free use of this public test is used up. It starts again tomorrow.",
            "full": "The storage of this public test is full."}


def recordings_a_day():
    """All visitors together. 0 stops their recordings."""
    try:
        return max(0, int(os.environ.get("DAILY_RECORDINGS", "40")))
    except ValueError:
        return 40


def _everyone(kind):
    return recordings_a_day() * {"recording": 1, "live": 150, "question": 5, "extra": 3, "photo": 5}[kind]


def _today():
    return time.strftime("%Y-%m-%d", time.gmtime())


def is_visitor(con, person_id):
    return con.execute("SELECT 1 FROM visitors WHERE person_id = ?", (person_id,)).fetchone() is not None


def _counted(con, member_id):
    """The person to count for, or None where there are no limits."""
    row = con.execute("""SELECT m.person_id FROM members m JOIN conversations c ON c.id = m.conversation_id
                         JOIN visitors v ON v.person_id = c.host_id WHERE m.id = ?""", (member_id,)).fetchone()
    return row and row["person_id"]


def _used(con, kind, person_id=None):
    return con.execute("SELECT COALESCE(SUM(amount), 0) FROM spent WHERE day = ? AND kind = ? AND person_id = COALESCE(?, person_id)",
                       (_today(), kind, person_id)).fetchone()[0]


def _reached(con, kind, person_id, amount):
    if kind in ("recording", "photo") and shutil.disk_usage(db.DATA).free < ROOM:
        return "full"
    if _used(con, kind) + amount > _everyone(kind):
        return "everyone"
    return "yours" if _used(con, kind, person_id) + amount > EACH[kind] else ""


def spend(member_id, kind, amount=1):
    """Counts it and returns "", or counts nothing and returns why not. It opens the database itself, so never call it while writing."""
    with db.connect() as con:
        person_id = _counted(con, member_id)
        if not person_id:
            return ""
        con.execute("BEGIN IMMEDIATE")  # two requests at once cannot both take the last one
        reached = _reached(con, kind, person_id, amount)
        if not reached:
            con.execute("DELETE FROM spent WHERE day < ?", (_today(),))
            con.execute("INSERT INTO spent VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET amount = amount + excluded.amount",
                        (_today(), person_id, kind, amount))
        return reached


def give_back(member_id, kind):
    with db.connect() as con:
        con.execute("UPDATE spent SET amount = amount - 1 WHERE day = ? AND person_id = ? AND kind = ? AND amount >= 1",
                    (_today(), _counted(con, member_id), kind))


def largest(member_id, normal):
    with db.connect() as con:
        return MAX_BYTES if _counted(con, member_id) else normal


def too_long(member_id, seconds):
    with db.connect() as con:
        return seconds > SECONDS + GRACE and _counted(con, member_id) is not None


def left(con, member_id):
    """For the recording page: what this person may still record today. None: no limits."""
    person_id = _counted(con, member_id)
    if not person_id:
        return None
    reached = _reached(con, "recording", person_id, 1)
    return {"seconds": SECONDS, "each": EACH["recording"], "problem": PROBLEMS.get(reached, ""),
            "left": 0 if reached else int(min(EACH["recording"] - _used(con, "recording", person_id), _everyone("recording") - _used(con, "recording")))}


def today(con):
    """For the owner."""
    return {"recordings": int(_used(con, "recording")), "of": recordings_a_day()}
