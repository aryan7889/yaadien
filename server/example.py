"""The example: one finished memory conversation that anyone may look at and hear, without joining or logging in. Only the owner of the
app chooses it, only from their own conversations. Looking never starts work for the AI, and nobody can change anything there without
being a member. See as_viewer in server/app.py."""
from server import comparison


def shown(con, conversation_id=None):
    """The example's conversation, or None. It needs two finished stories, so it is gone when people delete theirs."""
    row = con.execute("SELECT c.* FROM example e JOIN conversations c ON c.id = e.conversation_id WHERE c.id = COALESCE(?, c.id) AND c.type = 'memory'",
                      (conversation_id,)).fetchone()
    return row if row and len(comparison.stories(con, row["id"])) > 1 else None


def has(con, person_id):
    row = shown(con)
    return bool(row) and con.execute("SELECT 1 FROM members WHERE conversation_id = ? AND person_id = ?", (row["id"], person_id)).fetchone() is not None


def choices(con, host_id):
    rows = con.execute("SELECT id, title FROM conversations WHERE host_id = ? AND type = 'memory' ORDER BY created_at DESC", (host_id,)).fetchall()
    return [{"id": r["id"], "title": r["title"], "people": [n["name"] for n in con.execute(
        "SELECT p.name FROM members m JOIN people p ON p.id = m.person_id WHERE m.conversation_id = ? ORDER BY m.rowid", (r["id"],))]}
        for r in rows if len(comparison.stories(con, r["id"])) > 1]


def choose(con, conversation_id):
    con.execute("DELETE FROM example")
    if conversation_id:
        con.execute("INSERT INTO example VALUES (?)", (conversation_id,))
