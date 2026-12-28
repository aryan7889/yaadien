"""python -m unittest server.test_limits   A public test: what visitors may use, and the example that anyone may look at.
FFmpeg must be installed; Sarvam is replaced by a stand-in."""
import os
import unittest
from unittest.mock import patch

from server.test_app import JPEG, host_with, join, password_of, phone, MAY_BEGIN  # first: it points the app at an empty folder
from server.test_recordings import member, save, setUpModule, sound  # noqa: F401  (setUpModule: Sarvam's stand-in)

from server import audio, db, limits, live, starters, story, translation
from server.__main__ import make_owner


class Public(unittest.TestCase):
    def setUp(self):
        self.owner, self.mine, self.links = host_with("Dadi")
        make_owner(self.owner.get("/api/me").json()["person"]["id"])
        for change in (patch.object(starters, "may_begin", MAY_BEGIN), patch.dict(os.environ, {"ANYONE_CAN_START": "yes"})):
            change.start()
            self.addCleanup(change.stop)
        with db.connect() as con:
            con.execute("DELETE FROM spent")
            con.execute("DELETE FROM example")
        self.tone = sound("webm", "-c:a", "libopus")

    def visitor(self, code="", client=None, type="memory"):
        client = client or phone()
        client.post("/api/me", data={"name": "Visitor", **({"code": code} if code else {})}).raise_for_status()
        friend = client.post("/api/people", data={"name": "Friend"}).json()["id"]
        made = client.post("/api/conversations", json={"type": type, "title": "T", "password": password_of("Visitor"), "people": [{"id": friend}]})
        made.raise_for_status()
        return client, made.json()["id"], made.json()["links"][0]

    def limits(self, client, cid):
        return client.get(f"/api/conversations/{cid}").json()["limits"]


class Limits(Public):
    def test_a_visitor_has_a_share_and_nobody_else_is_limited(self):
        client, cid, link = self.visitor()
        self.assertEqual(self.limits(client, cid), {"seconds": 120, "each": 3, "left": 3, "problem": ""})
        for left in (2, 1, 0):
            self.assertEqual(save(client, cid, self.tone).status_code, 200)
            self.assertEqual(self.limits(client, cid)["left"], left)
        # Deleting does not give a new share, and a refused recording leaves no file.
        client.delete(f"/api/recordings/{member(client, cid, 'Visitor')['recording']['id']}").raise_for_status()
        files = set(audio.folder().iterdir())
        refused = save(client, cid, self.tone)
        self.assertEqual((refused.status_code, refused.json()["detail"]), (429, limits.PROBLEMS["yours"]))
        self.assertEqual(set(audio.folder().iterdir()), files)
        # The other person of the conversation has a share of their own.
        friend = join(link)
        self.assertEqual(self.limits(friend, cid)["left"], 3)
        for _ in range(5):
            self.assertEqual(save(self.owner, self.mine, self.tone).status_code, 200)
        self.assertIsNone(self.limits(self.owner, self.mine))
        self.assertIsNone(self.limits(join(self.links["Dadi"]), self.mine))

    def test_all_visitors_together_have_a_total(self):
        with patch.dict(os.environ, {"DAILY_RECORDINGS": "2"}):
            clients = [self.visitor() for _ in range(3)]
            answers = [save(client, cid, self.tone).status_code for client, cid, _ in clients]
            self.assertEqual(answers, [200, 200, 429])
            left = self.limits(*clients[2][:2])
            self.assertEqual((left["left"], left["problem"]), (0, limits.PROBLEMS["everyone"]))
            self.assertEqual(save(self.owner, self.mine, self.tone).status_code, 200)
            self.assertEqual(self.owner.get("/api/starters").json()["today"], {"recordings": 2, "of": 2})
            with patch.object(limits, "_today", lambda: "2999-01-01"):  # tomorrow
                self.assertEqual(save(*clients[2][:2], self.tone).status_code, 200)

    def test_the_total_holds_for_every_kind_of_place(self):
        with patch.dict(os.environ, {"DAILY_RECORDINGS": "0"}):
            for kind, path in (("memory", "conversations/{}/recordings"), ("family", "boards/{}/notes"), ("day", "days/{}/stories")):
                client, cid, _ = self.visitor(type=kind)
                answer = client.post(f"/api/{path.format(cid)}", files={"file": ("x", self.tone)}, data={"everyone": "true"})
                self.assertEqual(answer.status_code, 429, kind)

    def test_a_long_recording_never_reaches_sarvam(self):
        client, cid, _ = self.visitor()
        with patch.object(limits, "SECONDS", 1), patch.object(limits, "GRACE", 0), patch.object(story, "transcriber", side_effect=AssertionError) as asked:
            save(client, cid, self.tone).raise_for_status()
            recording = member(client, cid, "Visitor")["recording"]
            self.assertEqual((recording["status"], recording["error"], recording["can_retry"]), ("failed", limits.TOO_LONG, False))
            asked.assert_not_called()

    def test_a_file_that_is_no_recording_costs_nothing_and_a_large_one_is_refused(self):
        client, cid, _ = self.visitor()
        self.assertEqual(save(client, cid, b"no sound").status_code, 422)
        with patch.object(limits, "MAX_BYTES", 100):
            self.assertEqual(save(client, cid, self.tone).status_code, 422)
        self.assertEqual(self.limits(client, cid)["left"], 3)

    def test_live_words_and_questions_stop_quietly(self):
        client, cid, _ = self.visitor()
        heard, asked = [], []
        def hear(member_id, language, pcm, end):
            heard.append(len(pcm))
            return {"events": [], "available": True}
        with patch.dict(limits.EACH, {"live": 1.5, "question": 1}), patch.object(live, "hear", hear), \
                patch.object(live, "question", lambda *a: asked.append(a) or "Why?"):
            say = lambda: client.post(f"/api/conversations/{cid}/live?language=hi-IN", content=b"\0" * 32_000).json()["available"]
            self.assertEqual([say(), say()], [True, False])
            self.assertEqual(heard, [32_000, 0])  # nothing more goes to Sarvam
            ask = lambda: client.post(f"/api/conversations/{cid}/question", json={"said": "We left."}).json()["question"]
            self.assertEqual([ask(), ask(), len(asked)], ["Why?", None, 1])

    def test_everything_else_that_asks_the_ai_has_a_share(self):
        client, cid, link = self.visitor()
        friend = join(link)
        save(client, cid, self.tone), save(friend, cid, self.tone)
        design = client.get(f"/api/conversations/{cid}/postcards").json()[0]["design"]["id"]
        with patch.dict(limits.EACH, {"extra": 0, "photo": 0}), patch.object(translation, "run") as run:
            self.assertEqual(client.post(f"/api/conversations/{cid}/compare").status_code, 429)
            self.assertEqual(client.post(f"/api/designs/{design}/remake").status_code, 429)
            self.assertEqual(client.post(f"/api/recordings/{member(client, cid, 'Visitor')['recording']['id']}/retry").status_code, 429)
            self.assertEqual(client.get(f"/api/conversations/{cid}/words?language=hi-IN").json()["state"], "failed")
            run.assert_not_called()
            photo = client.post(f"/api/conversations/{cid}/photos", files={"photo": ("p", JPEG), "small": ("s", JPEG)})
            self.assertEqual(photo.status_code, 429)

    def test_an_invitation_ends_the_limits(self):
        invite = lambda: self.owner.post("/api/starters/links", json={"name": "Mentor"}).json()["url"].split("#")[1]
        client, cid, _ = self.visitor(invite())
        self.assertIsNone(self.limits(client, cid))
        client, cid, _ = self.visitor()
        self.assertTrue(client.get("/api/me").json()["visitor"])
        client.post("/api/me", data={"name": "Visitor", "code": "a guess"}).raise_for_status()
        self.assertIsNotNone(self.limits(client, cid))
        client.post("/api/me", data={"name": "Visitor", "code": invite()}).raise_for_status()
        self.assertIsNone(self.limits(client, cid))
        self.assertFalse(client.get("/api/me").json()["visitor"])

    def test_someone_who_was_stopped_stays_limited(self):
        client, cid, _ = self.visitor()
        self.owner.delete(f"/api/starters/{client.get('/api/me').json()['person']['id']}").raise_for_status()
        self.assertEqual(self.limits(client, cid)["left"], 3)

    def test_visitors_never_fill_the_disk(self):
        client, cid, _ = self.visitor()
        with patch.object(limits.shutil, "disk_usage", lambda _: type("Disk", (), {"free": 1})):
            self.assertEqual(save(client, cid, self.tone).status_code, 429)
            self.assertEqual(save(self.owner, self.mine, self.tone).status_code, 200)


class Example(Public):
    def setUp(self):
        super().setUp()
        self.dadi = join(self.links["Dadi"])
        save(self.owner, self.mine, self.tone), save(self.dadi, self.mine, self.tone)
        self.owner.post(f"/api/conversations/{self.mine}/photos", files={"photo": ("p", photo_of()), "small": ("s", photo_of())})

    def choose(self, cid, client=None):
        return (client or self.owner).put("/api/example", json={"id": cid}).status_code

    def looks(self, client, cid):
        """Every address that shows something of a memory conversation."""
        room = self.owner.get(f"/api/conversations/{cid}").json()
        dadi = member(self.owner, cid, "Dadi")
        clip = self.owner.get(f"/api/conversations/{cid}/postcards").json()[0]["points"][0]["clip_url"]
        paths = [f"/api/conversations/{cid}{rest}" for rest in ("", "/postcards", "/shared", f"/missed/{dadi['id']}", f"/board/{dadi['id']}", "/words?language=hi-IN")]
        paths += [f"/api/recordings/{dadi['recording']['id']}/audio", clip, *(p["url"] for p in room["photos"])]
        return {client.get(p).status_code for p in paths}

    def test_anyone_can_look_only_while_it_is_the_example(self):
        self.assertEqual(self.looks(phone(), self.mine), {404})
        self.assertEqual(self.choose(self.mine), 200)
        stranger = phone()
        self.assertEqual(stranger.get("/api/example").json(), {"id": self.mine})
        self.assertEqual(self.looks(stranger, self.mine), {200})
        room = stranger.get(f"/api/conversations/{self.mine}").json()
        self.assertEqual((room["me"], room["is_host"], room["public"], room["limits"]), ("", False, True, None))
        self.assertTrue(self.dadi.get(f"/api/conversations/{self.mine}").json()["public"])  # the people in it are told
        self.assertEqual(self.choose(None), 200)
        self.assertEqual((stranger.get("/api/example").json(), self.looks(stranger, self.mine)), ({"id": None}, {404}))

    def test_nobody_who_only_looks_can_change_or_start_anything(self):
        self.choose(self.mine)
        stranger, visitor = phone(), self.visitor()[0]
        dadi = member(self.owner, self.mine, "Dadi")
        photo = self.owner.get(f"/api/conversations/{self.mine}").json()["photos"][0]["id"]
        card = self.owner.get(f"/api/conversations/{self.mine}/postcards").json()[0]
        sentence = self.dadi.get(f"/api/recordings/{dadi['recording']['id']}/points").json()["sentences"][0]["id"]
        c, r = f"/api/conversations/{self.mine}", f"/api/recordings/{dadi['recording']['id']}"
        tries = [("POST", f"{c}/live?language=hi-IN", {"content": b"\0" * 320}), ("POST", f"{c}/question", {"json": {"said": "Hello"}}),
                 ("POST", f"{c}/recordings", {"files": {"file": ("x", self.tone)}}), ("POST", f"{c}/compare", {}), ("POST", f"{r}/retry", {}), ("DELETE", r, {}),
                 ("PATCH", f"/api/sentences/{sentence}", {"json": {"text": "New"}}), ("POST", f"/api/designs/{card['design']['id']}/remake", {}),
                 ("PUT", f"{c}/board/marks", {"json": {"key": "x", "mark": "unclear"}}), ("POST", f"{c}/photos", {"files": {"photo": ("p", JPEG), "small": ("s", JPEG)}}),
                 ("PATCH", f"/api/photos/{photo}", {"json": {"caption": "New"}}), ("DELETE", f"/api/photos/{photo}", {}),
                 ("POST", f"/api/members/{dadi['id']}/link", {}), ("POST", f"{c}/members", {"json": {"id": dadi["person"]["id"]}})]
        for client in (stranger, visitor):
            for method, path, more in tries:
                self.assertEqual(client.request(method, path, **more).status_code, 404, (method, path))
            self.assertEqual(client.put("/api/example", json={"id": None}).status_code, 404)
        with patch.object(translation, "run") as run:
            self.assertIn(stranger.get(f"{c}/words?language=ta-IN").json()["state"], ("ready", "failed"))
            run.assert_not_called()

    def test_other_conversations_stay_closed(self):
        client, theirs, link = self.visitor()
        self.choose(self.mine)
        stranger = phone()
        self.assertEqual(stranger.get(f"/api/conversations/{theirs}").status_code, 404)
        self.assertEqual(stranger.get("/api/conversations").json(), [])
        self.assertEqual(self.choose(theirs), 404)  # the owner cannot open someone else's
        self.assertEqual(self.choose(self.mine, client), 404)
        for type in ("family", "day", "work"):
            _, board, _ = host_with_owner(self.owner, type)
            self.assertEqual(self.choose(board), 404)

    def test_it_is_gone_when_a_story_is_deleted(self):
        self.choose(self.mine)
        stranger = phone()
        self.dadi.delete(f"/api/recordings/{member(self.dadi, self.mine, 'Dadi')['recording']['id']}").raise_for_status()
        self.assertEqual((stranger.get("/api/example").json(), stranger.get(f"/api/conversations/{self.mine}").status_code), ({"id": None}, 404))

    def test_faces_only_of_the_people_in_it(self):
        face = {"photo": ("p.jpg", JPEG, "image/jpeg")}
        me = self.owner.post("/api/me", data={"name": "Aarav"}, files=face).json()
        other = self.owner.post("/api/people", data={"name": "Nobody"}, files=face).json()
        stranger = phone()
        self.assertEqual(stranger.get(me["photo_url"]).status_code, 404)
        self.choose(self.mine)
        self.assertEqual((stranger.get(me["photo_url"]).status_code, stranger.get(other["photo_url"]).status_code), (200, 404))


def photo_of():
    """A real small picture."""
    import subprocess
    return subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=blue:s=64x48:d=1", "-frames:v", "1", "-f", "mjpeg", "-"],
                          capture_output=True, check=True).stdout


def host_with_owner(owner, type):
    person = owner.post("/api/people", data={"name": "Someone"}).json()["id"]
    made = owner.post("/api/conversations", json={"type": type, "title": "B", "password": password_of("Aarav"), "people": [{"id": person}]}).json()
    return owner, made["id"], made["links"]


if __name__ == "__main__":
    unittest.main()
