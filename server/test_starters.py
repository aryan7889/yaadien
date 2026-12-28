"""python -m unittest server.test_starters   Who can start conversations. Every other test lets anyone (see test_app)."""
import os
import unittest
from unittest.mock import patch

from server.test_app import enter, host_with, join, password_of, phone, token, MAY_BEGIN  # first: it points the app at an empty folder

from server import db, starters
from server.__main__ import make_owner

NO = "invitation"


class Starters(unittest.TestCase):
    def setUp(self):
        change = patch.object(starters, "may_begin", MAY_BEGIN)
        # Aarav owns the app. Dadi is only in one of his conversations.
        self.owner, self.cid, self.links = host_with("Dadi")
        self.me = self.owner.get("/api/me").json()["person"]["id"]
        self.assertIn("can invite", make_owner(self.me))
        change.start()
        self.addCleanup(change.stop)

    def invite(self, name="Nani"):
        answer = self.owner.post("/api/starters/links", json={"name": name})
        answer.raise_for_status()
        return answer.json()["url"].split("#")[1]

    def begin(self, code="", client=None, name="Nani"):
        client = client or phone()
        return client, client.post("/api/me", data={"name": name, **({"code": code} if code else {})})

    def starts(self, client, name="Nani"):
        added = client.post("/api/people", data={"name": "Someone"})
        if added.status_code != 200:
            return added.status_code
        return client.post("/api/conversations", json={"type": "memory", "title": "T", "password": password_of(name), "people": [{"id": added.json()["id"]}]}).status_code

    def test_a_stranger_cannot_start_and_leaves_nothing_behind(self):
        with db.connect() as con:
            count = lambda: [con.execute(f"SELECT count(*) FROM {t}").fetchone()[0] for t in ("people", "devices", "conversations")]
            before, files = count(), len(os.listdir(db.DATA / "avatars"))
            for code in ("", "a guess", "x" * 32):
                client, answer = self.begin(code)
                self.assertEqual(answer.status_code, 403)
                self.assertIn(NO, answer.json()["detail"])
                self.assertEqual(client.post("/api/me", data={"name": "A"}, files={"photo": ("p.jpg", b"\xff\xd8\xff" + b"0" * 50)}).status_code, 403)
                self.assertEqual(self.starts(client), 403)
                self.assertFalse(client.get("/api/me").json()["can_start"])
            self.assertEqual((count(), len(os.listdir(db.DATA / "avatars"))), (before, files))

    def test_someone_with_a_join_link_can_join_but_not_start(self):
        dadi = join(self.links["Dadi"])
        self.assertEqual(dadi.get(f"/api/conversations/{self.cid}").status_code, 200)
        self.assertEqual((self.begin(client=dadi)[1].status_code, self.starts(dadi)), (403, 403))
        self.assertEqual(dadi.get(f"/api/conversations/{self.cid}").status_code, 200)

    def test_an_invitation_works_once(self):
        code = self.invite()
        nani, answer = self.begin(code)
        self.assertEqual(answer.status_code, 200)
        self.assertTrue(nani.get("/api/me").json()["can_start"])
        self.assertEqual(self.starts(nani), 200)
        self.assertEqual(self.begin(code)[1].status_code, 403)
        with db.connect() as con:
            self.assertNotIn(self.invite(), "\n".join(con.iterdump()))  # only its hash is kept

    def test_an_invitation_ends_and_can_be_cancelled(self):
        code = self.invite()
        with db.connect() as con:
            con.execute("UPDATE start_links SET made_at = made_at - ?", (starters.LASTS + 1,))
        self.assertEqual(self.begin(code)[1].status_code, 403)
        code = self.invite("Arjun")
        waiting = self.owner.get("/api/starters").json()["links"]
        self.assertEqual([x["name"] for x in waiting], ["Arjun"])
        self.owner.delete(f"/api/starters/links/{waiting[0]['id']}").raise_for_status()
        self.assertEqual(self.begin(code)[1].status_code, 403)

    def test_only_the_owner_invites_and_only_while_logged_in(self):
        nani = self.begin(self.invite())[0]
        self.starts(nani)
        person = nani.get("/api/me").json()["person"]["id"]
        dadi = join(self.links["Dadi"])
        def refused(client):
            for answer in (client.get("/api/starters"), client.post("/api/starters/links", json={"name": "X"}), client.delete(f"/api/starters/{person}"),
                           client.delete("/api/starters/links/x")):
                self.assertEqual(answer.status_code, 404)
        for client in (nani, dadi, phone()):
            refused(client)
            self.assertFalse(client.get("/api/me").json()["owner"])
        self.assertTrue(self.owner.get("/api/me").json()["owner"])
        self.owner.post("/api/logout")
        refused(self.owner)
        enter(self.links["Dadi"], password_of("Dadi"), self.owner)  # someone else at the owner's computer
        refused(self.owner)

    def test_the_owner_can_stop_someone_who_then_keeps_what_they_have(self):
        nani = self.begin(self.invite())[0]
        self.assertEqual(self.starts(nani), 200)
        made = nani.get("/api/conversations").json()[0]["id"]
        saved = nani.get("/api/people").json()[0]["id"]
        person = nani.get("/api/me").json()["person"]["id"]
        listed = {p["id"]: p for p in self.owner.get("/api/starters").json()["people"]}
        self.assertEqual((listed[person]["name"], listed[person]["conversations"], listed[person]["owner"]), ("Nani", 1, False))
        self.owner.delete(f"/api/starters/{person}").raise_for_status()
        self.assertEqual((self.starts(nani), nani.post(f"/api/conversations/{made}/members", json={"id": saved}).status_code), (403, 403))
        self.assertEqual(nani.get(f"/api/conversations/{made}").status_code, 200)
        # A new invitation lets the same person start again.
        self.assertEqual(self.begin(self.invite(), nani)[1].json()["id"], person)
        self.assertEqual(self.starts(nani), 200)
        self.assertEqual(self.owner.delete(f"/api/starters/{self.me}").status_code, 404)  # not the owner

    def test_the_first_person_of_an_empty_app(self):
        with patch.object(starters, "nobody_yet", lambda con: True):
            with patch.dict(os.environ, {"START_CODE": "a long made-up code"}):
                self.assertFalse(phone().get("/api/me").json()["can_start"])
                self.assertEqual(self.begin()[1].status_code, 403)
                self.assertEqual(self.begin("a long made-up cod")[1].status_code, 403)
                first, answer = self.begin("a long made-up code")
                self.assertEqual((answer.status_code, first.get("/api/me").json()["owner"]), (200, True))
            self.assertTrue(phone().get("/api/me").json()["can_start"])  # on one's own computer nothing is asked
            self.assertTrue(self.begin()[0].get("/api/me").json()["owner"])
        with patch.dict(os.environ, {"START_CODE": "a long made-up code"}):  # it is worth nothing once there is an owner
            self.assertEqual(self.begin("a long made-up code")[1].status_code, 403)

    def test_a_public_test_lets_anyone_start_until_it_is_switched_off(self):
        with patch.dict(os.environ, {"ANYONE_CAN_START": "yes", "START_CODE": "a long made-up code"}):
            self.assertTrue(phone().get("/api/me").json()["can_start"])
            tester, answer = self.begin(name="Tester")
            self.assertEqual((answer.status_code, self.starts(tester, "Tester")), (200, 200))
            self.assertFalse(tester.get("/api/me").json()["owner"])
            self.assertEqual(tester.get(f"/api/conversations/{self.cid}").status_code, 404)  # nothing of anyone else
            self.assertTrue(self.owner.get("/api/starters").json()["anyone"])
            # Whoever the owner stopped stays stopped, unless they are invited again.
            person = tester.get("/api/me").json()["person"]["id"]
            self.owner.delete(f"/api/starters/{person}").raise_for_status()
            self.assertFalse(tester.get("/api/me").json()["can_start"])
            self.assertEqual((self.begin(client=tester)[1].status_code, self.starts(tester, "Tester")), (403, 403))
            self.assertEqual(self.begin(self.invite(), tester)[1].status_code, 200)
            with patch.object(starters, "nobody_yet", lambda con: True):  # an empty app still waits for its owner
                self.assertFalse(phone().get("/api/me").json()["can_start"])
                self.assertEqual(self.begin()[1].status_code, 403)
        self.assertEqual(self.begin()[1].status_code, 403)
        self.assertFalse(self.owner.get("/api/starters").json()["anyone"])
        self.assertEqual(self.starts(tester, "Tester"), 200)  # who came in while it was open can go on

    def test_a_database_from_before_keeps_everyone_who_could_start(self):
        with db.connect() as con:
            con.execute("DROP TABLE starters")
        db.prepare()
        db.prepare()
        me = self.owner.get("/api/me").json()
        self.assertEqual((me["can_start"], me["owner"]), (True, False))
        self.assertEqual(self.begin()[1].status_code, 403)
        with db.connect() as con:
            dadi = con.execute("SELECT person_id FROM members WHERE id = ?", (self.links["Dadi"]["member_id"],)).fetchone()[0]
            self.assertFalse(starters.can_start(con, dadi))
            self.assertTrue(starters.without_owner(con))
        self.assertEqual(make_owner(dadi), "No one with this name starts conversations here.")
        make_owner(self.me)
        with db.connect() as con:
            self.assertFalse(starters.without_owner(con))
        self.assertTrue(self.owner.get("/api/me").json()["owner"])


if __name__ == "__main__":
    unittest.main()
