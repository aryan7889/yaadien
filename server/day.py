"""Our Day: many people speak, and each speaker chooses who can hear each story. Every rule about who may hear one is here.
Someone who may not hear a story is never told that it exists, not even the person who set up Our Day."""
from server import story

# For "FROM recordings r JOIN members m ON m.id = r.member_id". The parameters are my member id and my member id.
# A listener gets a story only when it is finished, and only inside the same Our Day.
HEARS = """r.status = 'ready' AND EXISTS (
    SELECT 1 FROM day_stories d JOIN members me ON me.id = ? AND me.conversation_id = m.conversation_id
    WHERE d.recording_id = r.id AND (d.everyone OR EXISTS (
        SELECT 1 FROM day_listeners l WHERE l.recording_id = r.id AND l.member_id = ?)))"""


def others(con, conversation_id, member_id):
    return {r["id"] for r in con.execute("SELECT id FROM members WHERE conversation_id = ? AND id != ?", (conversation_id, member_id))}


def may_hear(con, member_id, recording_id):
    """For a story that someone else told."""
    return con.execute(f"SELECT 1 FROM recordings r JOIN members m ON m.id = r.member_id WHERE r.id = ? AND {HEARS}",
                       (recording_id, member_id, member_id)).fetchone() is not None


def open_to(con, recording_id, everyone, listeners):
    """Replaces the whole choice, so nobody from an earlier one is left."""
    con.execute("DELETE FROM day_stories WHERE recording_id = ?", (recording_id,))
    con.execute("INSERT INTO day_stories VALUES (?, ?)", (recording_id, int(everyone)))
    con.executemany("INSERT INTO day_listeners VALUES (?, ?)", [(recording_id, m) for m in set(listeners)])


def stories(con, conversation_id, member_id):
    """My own stories in any state, and the finished ones I may hear. Only the speaker sees the names of the chosen people; a
    listener sees "everyone", "me" (nobody else was chosen) or "some"."""
    found = []
    for r in con.execute(f"""SELECT r.*, d.everyone FROM recordings r JOIN members m ON m.id = r.member_id
                             LEFT JOIN day_stories d ON d.recording_id = r.id
                             WHERE m.conversation_id = ? AND (r.member_id = ? OR {HEARS}) ORDER BY r.created_at DESC""",
                         (conversation_id, member_id, member_id, member_id)).fetchall():
        chosen = [x["member_id"] for x in con.execute("SELECT member_id FROM day_listeners WHERE recording_id = ?", (r["id"],))]
        one = {"id": r["id"], "member_id": r["member_id"], "created_at": r["created_at"], "status": r["status"], "title": r["title"],
               "duration_sec": r["duration_sec"], "audio_url": f"/api/day-stories/{r['id']}/audio" if r["playback_path"] else None,
               "heard_by": "everyone" if r["everyone"] else "me" if chosen == [member_id] else "some",
               "points": [{"id": p["id"], "text": p["text"], "clip_url": f"/api/day-points/{p['id']}/clip"} for p in con.execute(
                   "SELECT id, text FROM points WHERE recording_id = ? ORDER BY position", (r["id"],))]}
        if r["member_id"] == member_id:
            one["mine"] = {"listeners": chosen, "error": r["error"], "can_retry": r["status"] == "failed" and r["error"] not in story.FINAL}
        found.append(one)
    return found
