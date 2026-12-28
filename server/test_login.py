"""python -m unittest server.test_login   The login of memory conversations, Our Day and family and friends boards. Work boards: test_work."""
import json
import unittest

from server.test_app import enter, host_with, join, password_of, phone, token  # first: it points the app at an empty folder

from server import db, login
from server.__main__ import new_password

KINDS = ("memory", "day", "family", "friends")


def before_logins(*people):
    """As in a database from before this change: these people joined, but have no password."""
    with db.connect() as con:
        for p in people:
            con.execute("DELETE FROM logins WHERE person_id = ?", (p,))
            con.execute("DELETE FROM logins_open WHERE person_id = ?", (p,))


def person(client, cid, name):
    return next(m for m in client.get(f"/api/conversations/{cid}").json()["members"] if m["person"]["name"] == name)


class Login(unittest.TestCase):
    def test_a_forwarded_link_opens_nothing_anywhere(self):
        for kind in KINDS:
            _, cid, links = host_with("Dadi", type=kind)
            join(links["Dadi"])
            thief = phone()
            opened = thief.post("/api/join", json={"token": token(links['Dadi'])}).json()
            self.assertEqual(opened, {"conversation_id": None, "login": {"name": "Dadi", "title": "Our Shimla trip", "type": kind, "new": False}})
            self.assertEqual(enter(links["Dadi"], "a wrong guess", thief).status_code, 422)
            self.assertEqual((thief.get(f"/api/conversations/{cid}").status_code, thief.get("/api/conversations").json(), thief.get("/api/me/cards").json()),
                             (404, [], []))
            self.assertEqual(thief.get(f"/api/conversations/{cid}/login").status_code, 404)

    def test_a_new_link_does_not_let_the_host_in_as_someone_else(self):
        host, cid, links = host_with("Dadi", type="day")
        join(links["Dadi"])
        link = host.post(f"/api/members/{links['Dadi']['member_id']}/link").json()
        self.assertFalse(phone().post("/api/join", json={"token": token(link)}).json()["login"]["new"])
        self.assertEqual(enter(link, "the host's guess").status_code, 422)

    def test_creating_needs_a_password_for_every_type(self):
        for kind in KINDS:
            host = phone()
            host.post("/api/me", data={"name": "A"})
            p = host.post("/api/people", data={"name": "B"}).json()["id"]
            self.assertEqual(host.get("/api/me").json()["login"], "new")
            body = {"type": kind, "title": "T", "people": [{"id": p}]}
            self.assertEqual(host.post("/api/conversations", json=body).status_code, 422)
            self.assertEqual(host.post("/api/conversations", json=body | {"password": "short"}).status_code, 422)
            host.post("/api/conversations", json=body | {"password": "long enough"}).raise_for_status()
            self.assertEqual(host.get("/api/me").json()["login"], "open")
            host.post("/api/conversations", json=body).raise_for_status()  # logged in: not asked again

    # ---------- people from before logins ----------

    def test_someone_who_joined_before_chooses_a_password_on_their_own_device(self):
        host, cid, links = host_with("Dadi")
        dadi = join(links["Dadi"])
        before_logins(person(host, cid, "Dadi")["person"]["id"], person(host, cid, "Aarav")["person"]["id"])
        for client, name in ((dadi, "Dadi"), (host, "Aarav")):
            self.assertEqual(client.get(f"/api/conversations/{cid}").status_code, 401)
            self.assertTrue(client.get("/api/conversations").json()[0]["locked"])
            info = client.get(f"/api/conversations/{cid}/login").json()
            self.assertEqual([(p["name"], p["state"]) for p in info["people"]], [(name, "new")])
            self.assertEqual(client.post(f"/api/conversations/{cid}/login", json={"password": "short"}).status_code, 422)
            client.post(f"/api/conversations/{cid}/login", json={"password": password_of(name)}).raise_for_status()
            self.assertEqual(client.get(f"/api/conversations/{cid}").status_code, 200)
        self.assertTrue(host.get(f"/api/conversations/{cid}").json()["is_host"])
        # A stranger's device never could.
        self.assertEqual(phone().post(f"/api/conversations/{cid}/login", json={"password": "long enough"}).status_code, 404)

    def test_after_a_reset_only_the_new_link_lets_them_choose(self):
        for kind in KINDS:
            host, cid, links = host_with("Dadi", "Papa", type=kind)
            dadi, papa = join(links["Dadi"]), join(links["Papa"])
            member = links["Dadi"]["member_id"]
            self.assertEqual(papa.post(f"/api/members/{member}/link?forget=true").status_code, 404)
            link = host.post(f"/api/members/{member}/link?forget=true").json()
            self.assertEqual(dadi.get(f"/api/conversations/{cid}").status_code, 401)
            self.assertEqual(dadi.get(f"/api/conversations/{cid}/login").json()["people"][0]["state"], "link")
            self.assertEqual(dadi.post(f"/api/conversations/{cid}/login", json={"password": "something new"}).status_code, 404)
            self.assertEqual(phone().post("/api/join", json={"token": token(links['Dadi'])}).status_code, 404)
            self.assertEqual(enter(link, "something new", dadi).status_code, 200)
            self.assertEqual(dadi.get(f"/api/conversations/{cid}").status_code, 200)
            self.assertEqual(papa.get(f"/api/conversations/{cid}").status_code, 200)
            self.assertEqual(host.post(f"/api/members/{host.get(f'/api/conversations/{cid}').json()['me']}/link?forget=true").status_code, 404)

    def test_the_hosts_own_password_is_forgotten_on_the_computer_itself(self):
        host, cid, _ = host_with("Dadi")
        me = person(host, cid, "Aarav")["person"]["id"]
        self.assertIn("No one", new_password("Nobody by this name"))
        self.assertIn("more than one", new_password("Aarav"))  # every test has an Aarav
        self.assertEqual(host.get(f"/api/conversations/{cid}").status_code, 200)
        new_password(me)
        self.assertEqual(host.get(f"/api/conversations/{cid}").status_code, 401)
        host.post(f"/api/conversations/{cid}/login", json={"password": "my new password"}).raise_for_status()
        self.assertTrue(host.get(f"/api/conversations/{cid}").json()["is_host"])

    # ---------- how long, and who ----------

    def ends(self, name_id, column):
        with db.connect() as con:
            return con.execute(f"SELECT {column} - unixepoch() FROM logins_open WHERE person_id = ?", (name_id,)).fetchone()[0]

    def test_family_stays_logged_in_but_work_does_not(self):
        host, cid, links = host_with("Dadi", type="family")
        ids = [p["id"] for p in host.get("/api/people").json()]
        work = host.post("/api/conversations", json={"type": "work", "title": "Feedback", "people": [{"id": i} for i in ids]}).json()
        me = person(host, cid, "Aarav")["person"]["id"]
        with db.connect() as con:
            con.execute("UPDATE logins_open SET ends_at = unixepoch() - 1, stays_until = unixepoch() + 5 WHERE person_id = ?", (me,))
        self.assertEqual([host.get(f"/api/conversations/{c}").status_code for c in (work["id"], cid)], [401, 200])
        self.assertGreater(self.ends(me, "stays_until"), 80 * 24 * 3600)  # using it keeps it open
        # Using the family board must never bring the work login back.
        self.assertEqual(host.get(f"/api/conversations/{work['id']}").status_code, 401)
        self.assertEqual({c["type"]: c["locked"] for c in host.get("/api/conversations").json()}, {"work": True, "family": False})
        self.assertEqual((host.get("/api/me").json()["work"], host.get("/api/me").json()["login"]), ("password", "open"))
        with db.connect() as con:
            con.execute("UPDATE logins_open SET stays_until = unixepoch() - 1 WHERE person_id = ?", (me,))
        self.assertEqual(host.get(f"/api/conversations/{cid}").status_code, 401)

    def test_two_people_take_turns_on_one_phone(self):
        _, cid, links = host_with("Dadi", "Papa", type="family")
        shared = join(links["Dadi"])
        self.assertIsNotNone(shared.post("/api/join", json={"token": token(links['Papa'])}).json()["login"])  # Papa's link asks, although Dadi is logged in
        enter(links["Papa"], password_of("Papa"), shared).raise_for_status()
        me = lambda: next(m["person"]["name"] for c in [shared.get(f"/api/conversations/{cid}").json()] for m in c["members"] if m["id"] == c["me"])
        self.assertEqual(me(), "Papa")
        self.assertIsNotNone(shared.post("/api/join", json={"token": token(links['Dadi'])}).json()["login"])  # and now Dadi's asks too
        shared.post("/api/logout")
        people = shared.get(f"/api/conversations/{cid}/login").json()["people"]
        self.assertEqual([p["name"] for p in people], ["Papa", "Dadi"])
        self.assertEqual(shared.post(f"/api/conversations/{cid}/login", json={"password": password_of("Papa"), "member_id": people[1]["member_id"]}).status_code, 422)
        shared.post(f"/api/conversations/{cid}/login", json={"password": password_of("Dadi"), "member_id": people[1]["member_id"]}).raise_for_status()
        self.assertEqual(me(), "Dadi")
        self.assertEqual(shared.post(f"/api/conversations/{cid}/login", json={"password": "x", "member_id": "someone"}).status_code, 404)

    def test_the_same_person_everywhere_after_a_switch(self):
        """Dadi logs in on one board; the other boards of that family are then opened as Dadi too, not as whoever was last there."""
        host, first, links = host_with("Dadi", "Papa", type="family")
        ids = [{"id": p["id"]} for p in host.get("/api/people").json()]
        made = host.post("/api/conversations", json={"type": "memory", "title": "Second", "people": ids}).json()
        second = {x["name"]: x for x in made["links"]}
        shared = join(links["Dadi"])
        shared.post("/api/join", json={"token": token(second['Dadi'])}).raise_for_status()
        for link in (links["Papa"], second["Papa"]):
            enter(link, password_of("Papa"), shared).raise_for_status()
        dadi = shared.get(f"/api/conversations/{first}/login").json()["people"][1]
        shared.post(f"/api/conversations/{first}/login", json={"password": password_of("Dadi"), "member_id": dadi["member_id"]}).raise_for_status()
        seen = shared.get(f"/api/conversations/{made['id']}").json()
        self.assertEqual(next(m["person"]["name"] for m in seen["members"] if m["id"] == seen["me"]), "Dadi")

    def test_two_families_on_one_phone_do_not_log_each_other_out(self):
        _, a, links_a = host_with("Dadi")
        _, b, links_b = host_with("Nani", type="day")
        one = join(links_a["Dadi"])
        enter(links_b["Nani"], password_of("Nani"), one).raise_for_status()
        self.assertEqual([one.get(f"/api/conversations/{c}").status_code for c in (a, b)], [200, 200])

    def test_logging_out_closes_everything_on_the_device(self):
        for kind in KINDS:
            _, cid, links = host_with("Dadi", type=kind)
            dadi = join(links["Dadi"])
            seen = dadi.get(f"/api/conversations/{cid}").json()
            dadi.post("/api/logout").raise_for_status()
            self.assertEqual([dadi.get(f"/api/{p}").status_code for p in (
                f"conversations/{cid}", f"conversations/{cid}/postcards", f"boards/{cid}/notes", f"days/{cid}/stories")][0], 401)
            for path in (f"conversations/{cid}/postcards", f"conversations/{cid}/shared", f"boards/{cid}/notes", f"days/{cid}/stories"):
                self.assertIn(dadi.get(f"/api/{path}").status_code, (401, 404))
            self.assertEqual(dadi.get("/api/me/cards").json(), [])
            listed = dadi.get("/api/conversations").json()[0]
            self.assertEqual((listed["locked"], [m["person"]["name"] for m in listed["members"]], listed["photos"]), (True, ["Dadi"], []))
            self.assertNotIn("Aarav", json.dumps(listed))
            self.assertEqual(seen["locked"], False)

    def test_guessing_is_stopped_here_too(self):
        _, cid, links = host_with("Dadi")
        dadi = join(links["Dadi"])
        dadi.post("/api/logout")
        for _ in range(login.TRIES):
            self.assertEqual(dadi.post(f"/api/conversations/{cid}/login", json={"password": "guess guess"}).status_code, 422)
        self.assertIn("Too many", dadi.post(f"/api/conversations/{cid}/login", json={"password": password_of("Dadi")}).json()["detail"])


if __name__ == "__main__":
    unittest.main()
