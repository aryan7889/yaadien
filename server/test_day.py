"""python -m unittest server.test_day   (Our Day. Sarvam is replaced by a stand-in; FFmpeg must be installed)"""
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from server.test_app import enter, host_with, join, password_of, phone, token  # first: it points the app at an empty folder
from server.test_recordings import setUpModule, sound  # noqa: F401  setUpModule gives a stand-in for Sarvam

import follow_up

from server import day, db, story


class Day(unittest.TestCase):
    def setUp(self):
        self.host, self.cid, self.links = host_with("Mummy", "Papa", "Arjun", "Meera", type="day")
        self.tone = sound("webm", "-c:a", "libopus")
        self.phones = {name: join(link) for name, link in self.links.items()}
        self.phones["Aarav"] = self.host  # who set it up
        self.ids = {m["person"]["name"]: m["id"] for m in self.room(self.host)["members"]}

    def room(self, client):
        return client.get(f"/api/conversations/{self.cid}").json()

    def tell(self, who, *listeners, everyone=False):
        answer = self.phones[who].post(f"/api/days/{self.cid}/stories?language=hi-IN", files={"file": ("x", self.tone)},
                                       data={"everyone": str(everyone).lower(), "listeners": [self.ids[n] for n in listeners]})
        answer.raise_for_status()
        return answer.json()["id"]

    def stories(self, who):
        return self.phones[who].get(f"/api/days/{self.cid}/stories").json()

    def hearing(self, story_id):
        """Whoever has the story, as the server tells and as it plays. The two must agree."""
        told = {who for who in self.phones if story_id in [s["id"] for s in self.stories(who)]}
        plays = {who for who, client in self.phones.items() if client.get(f"/api/day-stories/{story_id}/audio").status_code == 200}
        self.assertEqual(told, plays)
        return told

    def test_a_private_story_cannot_be_found_or_played_by_anyone_else(self):
        """The "Done when" of step 1: asked directly, with the real addresses, everyone else gets the same answer as for nothing."""
        empty = {who: self.room(client) for who, client in self.phones.items()}
        lists = {who: client.get("/api/conversations").text for who, client in self.phones.items()}
        private = self.tell("Arjun", "Mummy")
        [mine] = self.stories("Arjun")
        clip = mine["points"][0]["clip_url"]
        self.assertEqual(self.hearing(private), {"Arjun", "Mummy"})
        self.assertEqual(self.phones["Mummy"].get(clip).status_code, 200)
        strangers = {"nobody": phone(), "another family": host_with("Mummy", type="day")[0]}
        for who, client in {**self.phones, **strangers}.items():
            if who in ("Arjun", "Mummy"):
                continue
            nothing = client.get("/api/day-stories/nothing/audio")
            for method, address, body in (
                    ("GET", f"/api/day-stories/{private}/audio", None), ("GET", clip, None),
                    ("POST", f"/api/day-stories/{private}/retry", None), ("DELETE", f"/api/day-stories/{private}", None),
                    ("PUT", f"/api/day-stories/{private}/listeners", {"everyone": True}),
                    # the addresses of memory conversations and boards
                    ("GET", f"/api/recordings/{private}/audio", None), ("GET", f"/api/recordings/{private}/points", None),
                    ("GET", clip.replace("day-points", "points"), None), ("GET", f"/api/notes/{private}/audio", None),
                    ("GET", f"/api/notes/{private}/lines", None), ("DELETE", f"/api/notes/{private}", None),
                    ("DELETE", f"/api/recordings/{private}", None), ("GET", f"/api/conversations/{self.cid}/postcards", None),
                    ("GET", f"/api/conversations/{self.cid}/shared", None), ("GET", f"/api/boards/{self.cid}/notes", None),
                    ("GET", f"/api/conversations/{self.cid}/words?language=en-IN", None)):
                answer = client.request(method, address, json=body)
                self.assertEqual((answer.status_code, answer.text), (404, nothing.text), (who, method, address))
        for who in ("Aarav", "Papa", "Meera"):  # nothing else gives it away
            self.assertEqual(self.stories(who), [])
            self.assertEqual(self.room(self.phones[who]), empty[who])
            self.assertEqual(self.phones[who].get("/api/conversations").text, lists[who])
        for client in strangers.values():
            self.assertEqual(client.get(f"/api/days/{self.cid}/stories").status_code, 404)
        self.assertEqual(self.hearing(private), {"Arjun", "Mummy"})  # and nothing they tried changed it

    def test_everyone_or_several_people(self):
        self.assertEqual(self.hearing(self.tell("Meera", everyone=True)), set(self.phones))
        self.assertEqual(self.hearing(self.tell("Meera", "Mummy", "Papa")), {"Meera", "Mummy", "Papa"})
        self.assertEqual([s["heard_by"] for s in self.stories("Mummy")], ["some", "everyone"])
        self.tell("Arjun", "Mummy")
        self.assertEqual(self.stories("Mummy")[0]["heard_by"], "me")

    def test_only_the_speaker_sees_whom_they_chose(self):
        self.tell("Arjun", "Mummy", "Papa")
        self.assertEqual(set(self.stories("Arjun")[0]["mine"]["listeners"]), {self.ids["Mummy"], self.ids["Papa"]})
        seen = self.stories("Mummy")[0]
        self.assertNotIn("mine", seen)
        self.assertNotIn(self.ids["Papa"], json.dumps(seen))
        self.assertEqual(seen["member_id"], self.ids["Arjun"])

    def test_an_unclear_choice_is_not_saved(self):
        other_family = host_with("Mummy", type="day")
        stranger = other_family[0].get(f"/api/conversations/{other_family[1]}").json()["me"]
        kept = self.tell("Arjun", "Mummy")
        files = set((db.DATA / "recordings").iterdir())
        for choice in ({}, {"everyone": "true", "listeners": [self.ids["Mummy"]]}, {"listeners": [self.ids["Arjun"]]},
                       {"listeners": [self.ids["Mummy"], stranger]}, {"everyone": "perhaps"}):
            answer = self.phones["Arjun"].post(f"/api/days/{self.cid}/stories", files={"file": ("x", self.tone)}, data=choice)
            self.assertEqual(answer.status_code, 422, choice)
        self.assertEqual(self.phones["Arjun"].put(f"/api/day-stories/{kept}/listeners", json={}).status_code, 422)
        self.assertEqual([s["id"] for s in self.stories("Arjun")], [kept])
        self.assertEqual(self.hearing(kept), {"Arjun", "Mummy"})
        self.assertEqual(set((db.DATA / "recordings").iterdir()), files)

    def test_changing_the_choice_works_at_once(self):
        told = self.tell("Arjun", everyone=True)
        change = lambda **body: self.phones["Arjun"].put(f"/api/day-stories/{told}/listeners", json=body).raise_for_status()
        change(listeners=[self.ids["Papa"]])
        self.assertEqual(self.hearing(told), {"Arjun", "Papa"})
        change(listeners=[self.ids["Mummy"]])
        self.assertEqual(self.hearing(told), {"Arjun", "Mummy"})
        change(everyone=True)
        self.assertEqual(self.hearing(told), set(self.phones))
        self.assertEqual(self.phones["Mummy"].put(f"/api/day-stories/{told}/listeners", json={"everyone": True}).status_code, 404)

    def test_every_story_stays_and_one_can_be_deleted(self):
        first, second = self.tell("Arjun", "Mummy"), self.tell("Arjun", everyone=True)
        self.assertEqual([s["id"] for s in self.stories("Mummy")], [second, first])
        self.phones["Arjun"].delete(f"/api/day-stories/{first}").raise_for_status()
        self.assertEqual((self.hearing(first), self.hearing(second)), (set(), set(self.phones)))
        self.assertFalse((db.DATA / "clips" / first).exists())
        with db.connect() as con:
            self.assertEqual(con.execute("SELECT count(*) FROM day_listeners WHERE recording_id = ?", (first,)).fetchone()[0], 0)

    def test_the_days_card_has_every_voice_and_yesterdays_stays(self):
        """The "Done when" of step 2, on the server's side: each story names its own speaker and plays, and older days are kept."""
        old = self.tell("Meera", everyone=True)
        with db.connect() as con:
            con.execute("UPDATE recordings SET created_at = created_at - 86400 WHERE id = ?", (old,))
        told = {self.tell("Arjun", "Mummy"): "Arjun", self.tell("Meera", everyone=True): "Meera", self.tell("Papa", "Mummy", "Meera"): "Papa"}
        heard = self.stories("Mummy")
        self.assertEqual([(s["id"], s["member_id"]) for s in reversed(heard)], [(old, self.ids["Meera"])] + [(i, self.ids[n]) for i, n in told.items()])
        self.assertGreater(heard[-2]["created_at"] - heard[-1]["created_at"], 80000)
        for s in heard:
            self.assertEqual(self.phones["Mummy"].get(s["audio_url"]).headers["content-type"], "audio/mpeg")

    def test_only_listeners_get_the_question_and_it_names_its_sentence(self):
        with patch.object(day, "find_question", lambda said: (0, "What did Papa laugh about?")):
            told = self.tell("Arjun", "Mummy")
        self.assertEqual(self.stories("Mummy")[0]["question"], {"text": "What did Papa laugh about?", "said": "Papa laughed."})
        self.assertNotIn("laugh about", json.dumps(self.stories("Arjun")))
        for who in ("Papa", "Meera", "Aarav"):
            self.assertEqual(self.stories(who), [])
        self.phones["Arjun"].put(f"/api/day-stories/{told}/listeners", json={"listeners": [self.ids["Papa"]]}).raise_for_status()
        self.assertEqual((self.stories("Mummy"), self.stories("Papa")[0]["question"]["said"]), ([], "Papa laughed."))
        self.phones["Arjun"].delete(f"/api/day-stories/{told}").raise_for_status()
        with db.connect() as con:
            self.assertIsNone(con.execute("SELECT 1 FROM day_questions WHERE recording_id = ?", (told,)).fetchone())

    def test_no_question_looks_the_same_whatever_the_reason(self):
        def broken(_):
            raise RuntimeError
        asked = []
        self.tell("Arjun", "Mummy")  # nothing good to ask, or a painful story
        with patch.object(day, "find_question", broken):
            later = self.tell("Meera", "Mummy")  # Sarvam did not answer: the story is there all the same
        self.assertEqual([s["question"] for s in self.stories("Mummy")], [None, None])
        with patch.object(day, "find_question", lambda said: asked.append(said) or (0, "Why did Papa laugh?")):
            day.resume_unfinished()  # the next start asks only for the one that failed
            self.assertEqual(self.stories("Mummy")[0]["question"]["text"], "Why did Papa laugh?")
            self.assertIsNone(self.stories("Mummy")[1]["question"])
            count = len(asked)
            day.resume_unfinished()
        self.assertEqual((len(asked), self.stories("Mummy")[0]["id"]), (count, later))

    def test_people_who_join_later(self):
        private, open_ = self.tell("Arjun", "Mummy"), self.tell("Arjun", everyone=True)
        dadi = self.host.post("/api/people", data={"name": "Dadi"}).json()["id"]
        self.phones["Dadi"] = join(self.host.post(f"/api/conversations/{self.cid}/members", json={"id": dadi}).json())
        self.assertEqual((self.hearing(private), "Dadi" in self.hearing(open_)), ({"Arjun", "Mummy"}, True))

    def test_a_shared_phone_shows_the_stories_of_whoever_is_open(self):
        private = self.tell("Arjun", "Mummy")
        shared = self.phones["Mummy"]
        enter(self.links["Meera"], password_of("Meera"), shared).raise_for_status()
        self.assertEqual(shared.get(f"/api/day-stories/{private}/audio").status_code, 404)

    def test_a_story_that_is_not_ready_is_only_its_speakers(self):
        def broken(*_):
            raise ValueError
        with patch.object(story, "story_model", broken), patch.object(story, "WAITS", (0,)):
            told = self.tell("Arjun", everyone=True)
        self.assertEqual(self.hearing(told), {"Arjun"})
        self.assertTrue(self.stories("Arjun")[0]["mine"]["can_retry"])
        self.phones["Arjun"].post(f"/api/day-stories/{told}/retry").raise_for_status()
        self.assertEqual(self.hearing(told), set(self.phones))

    def test_no_postcard_is_made_and_restarting_does_not_make_one(self):
        told = self.tell("Arjun", everyone=True)
        story.resume_unfinished()
        with db.connect() as con:
            for table, column in (("card_designs", "source_id"), ("scrapbooks", "recording_id")):
                self.assertIsNone(con.execute(f"SELECT 1 FROM {table} WHERE {column} = ?", (told,)).fetchone())

    def test_other_kinds_have_no_day_stories(self):
        for kind in ("memory", "family"):
            host, cid, _ = host_with("Mummy", type=kind)
            answer = host.post(f"/api/days/{cid}/stories", files={"file": ("x", self.tone)}, data={"everyone": "true"})
            self.assertEqual((answer.status_code, host.get(f"/api/days/{cid}/stories").status_code), (404, 404))
        for address in (f"/api/conversations/{self.cid}/recordings", f"/api/boards/{self.cid}/notes"):
            self.assertEqual(self.host.post(address, files={"file": ("x", self.tone)}).status_code, 404)


class Question(unittest.TestCase):
    """The rules around the AI. engine/check_follow_up.py tries the AI itself."""
    SAID = ["We played cricket after school.", "Then Ravi hit a six.", "Coach clapped."]
    FINE = {"answer": "nothing", "answered": False, "takes_for_granted": "Ravi hit a six", "said_in": "s2", "wrong": False, "kind": True}
    IDEA = {"sentence_id": "s2", "about": "a six", "question": "How did Ravi hit it?"}

    def ask(self, pain=(False, False), ideas=(IDEA,), checks=(FINE, FINE)):
        left = {"painful": [{"words": "", "painful": p} for p in pain], "questions": [{"questions": list(ideas)}, {"questions": []}], "answer": list(checks)}
        calls = []

        def answer(client, system, user, schema, validate, **_):
            kind = next(k for k in left if k in schema["properties"])
            calls.append(kind)
            return left[kind].pop(0)
        with patch.object(follow_up.llm, "ask", answer):
            return follow_up.find(None, self.SAID), calls

    def test_a_question_comes_from_a_sentence_the_child_said(self):
        self.assertEqual(self.ask()[0], (1, "How did Ravi hit it?"))
        for change in ({"sentence_id": "s9"}, {"sentence_id": "s1"}, {"sentence_id": "none"}, {"about": "a goal"}, {"about": ""},
                       {"question": "How did Ramesh and Ravi hit it?"}, {"question": "Tell me about it"}):
            self.assertIsNone(self.ask(ideas=[{**self.IDEA, **change}])[0], change)

    def test_one_doubt_is_enough_for_no_question(self):
        for change in ({"answered": True}, {"said_in": "none"}, {"said_in": "s4"}, {"wrong": True}, {"kind": False}):
            self.assertIsNone(self.ask(checks=[self.FINE, {**self.FINE, **change}])[0], change)

    def test_a_painful_story_is_not_even_thought_about(self):
        for pain in ((True, False), (False, True), (True, True)):
            found, calls = self.ask(pain=pain)
            self.assertEqual((found, set(calls)), (None, {"painful"}))

    def test_every_part_of_a_long_story_is_read(self):
        parts = follow_up._parts([f"Sentence {n} " + "x" * 200 for n in range(200)])
        self.assertGreater(len(parts), 3)
        self.assertEqual(sum(p.count("\n") for p in parts), 200)


class OlderDatabase(unittest.TestCase):
    def test_it_learns_the_new_kind_and_loses_nothing(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder, patch.object(db, "DATA", Path(folder)), patch.object(db, "_open", None):
            con = sqlite3.connect(Path(folder) / "app.db")
            con.executescript(db.SCHEMA.replace("'memory', 'day',", "'memory',"))
            con.execute("INSERT INTO people (id, created_by, name, created_at) VALUES ('p', 'p', 'Dadi', 1)")
            con.execute("INSERT INTO conversations (id, host_id, type, title, created_at) VALUES ('c', 'p', 'memory', 'Shimla', 1)")
            con.execute("INSERT INTO members (id, conversation_id, person_id) VALUES ('m', 'c', 'p')")
            con.execute("INSERT INTO recordings (id, member_id, original_path, language, status, created_at) VALUES ('r', 'm', 'x', 'hi-IN', 'ready', 1)")
            con.commit()
            con.close()
            for _ in range(2):  # the second start finds nothing to do
                db.prepare()
                db._open.close()
                db._open = None
            with db.connect() as con:
                self.assertEqual([con.execute(f"SELECT count(*) FROM {t}").fetchone()[0] for t in ("conversations", "members", "recordings")], [1, 1, 1])
                con.execute("INSERT INTO conversations (id, host_id, type, title, created_at) VALUES ('d', 'p', 'day', 'Our Day', 2)")
                self.assertIsNone(con.execute("PRAGMA foreign_key_check").fetchone())
                self.assertTrue(con.execute("SELECT 1 FROM sqlite_master WHERE name = 'forget_conversations_words'").fetchone())
                con.execute("DELETE FROM conversations WHERE id = 'c'")
                self.assertEqual(con.execute("SELECT count(*) FROM recordings").fetchone()[0], 0)


if __name__ == "__main__":
    unittest.main()
