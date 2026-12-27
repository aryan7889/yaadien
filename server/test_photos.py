"""python -m unittest server.test_photos   (FFmpeg makes the test photos)"""
import subprocess
import unittest

from server.test_app import host_with, join, phone  # first: it points the app at an empty folder

from server import photos

PLACE = b"GPS 31.1048 N, 77.1734 E"


def picture(width=64, height=48):
    return subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", f"testsrc=size={width}x{height}", "-frames:v", "1",
                           "-pix_fmt", "yuvj420p", "-c:v", "mjpeg", "-f", "image2pipe", "-"], capture_output=True, check=True).stdout


GOOD = picture()


def with_place(data):
    """The same photo the way a phone's camera saves it, with the place inside."""
    exif = b"Exif\0\0" + PLACE
    return data[:2] + b"\xff\xe1" + (len(exif) + 2).to_bytes(2, "big") + exif + data[2:] + PLACE


def add(client, cid, data=GOOD, small=GOOD):
    return client.post(f"/api/conversations/{cid}/photos", files={"photo": ("p.jpg", data), "small": ("s.jpg", small)})


def seen(client, cid):
    return client.get(f"/api/conversations/{cid}").json()["photos"]


class Photos(unittest.TestCase):
    def setUp(self):
        self.host, self.cid, links = host_with("Dadi", "Papa")
        self.dadi, self.papa = join(links["Dadi"]), join(links["Papa"])

    def test_a_photo_from_one_phone_is_on_the_others(self):
        for client in (self.dadi, self.dadi, self.papa):
            add(client, self.cid).raise_for_status()
        for client in (self.host, self.dadi, self.papa):
            wall = seen(client, self.cid)
            self.assertEqual([(p["width"], p["height"]) for p in wall], [(64, 48)] * 3)
            for url in (wall[0]["url"], wall[0]["small_url"]):
                answer = client.get(url)
                self.assertEqual((answer.status_code, answer.headers["content-type"]), (200, "image/jpeg"))
        self.assertEqual(wall[0]["added_by"], wall[1]["added_by"])
        self.assertNotEqual(wall[0]["added_by"], wall[2]["added_by"])

    def test_the_place_inside_a_photo_is_dropped(self):
        located = with_place(GOOD)
        self.assertIn(PLACE, located)
        add(self.dadi, self.cid, located, located).raise_for_status()
        photo = seen(self.papa, self.cid)[0]
        for url in (photo["url"], photo["small_url"]):
            data = self.papa.get(url).content
            self.assertNotIn(PLACE, data)
            subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-f", "mjpeg", "-i", "-", "-f", "null", "-"], input=data, check=True)

    def test_other_files_are_refused(self):
        for bad in (b"", b"<svg onload=alert(1)>", b"\xff\xd8\xff\xe0", GOOD[:200], b"\x89PNG\r\n", GOOD + b"0" * photos.MAX_BYTES):
            self.assertEqual(add(self.dadi, self.cid, bad).status_code, 422)
            self.assertEqual(add(self.dadi, self.cid, GOOD, bad).status_code, 422)
        self.assertEqual(seen(self.dadi, self.cid), [])

    def test_only_the_person_who_added_it_changes_it(self):
        url = f"/api/photos/{add(self.dadi, self.cid).json()['id']}"
        for other in (self.papa, self.host, phone()):
            self.assertEqual(other.patch(url, json={"caption": "Mine"}).status_code, 404)
            self.assertEqual(other.delete(url).status_code, 404)
            self.assertEqual(other.post(f"{url}/restore").status_code, 404)
        self.dadi.patch(url, json={"caption": "  Tea at the station "}).raise_for_status()
        self.assertEqual(seen(self.papa, self.cid)[0]["caption"], "Tea at the station")
        self.assertEqual(self.dadi.patch(url, json={"caption": "x" * 121}).status_code, 422)

    def test_remove_undo_and_final_delete(self):
        url = f"/api/photos/{add(self.dadi, self.cid).json()['id']}"
        files = {p for p in photos.folder().iterdir() if url[-32:] in p.name}
        self.assertEqual(len(files), 2)
        self.dadi.delete(url).raise_for_status()
        self.assertEqual(seen(self.papa, self.cid), [])
        self.assertEqual(self.papa.get(f"{url}/file").status_code, 404)
        self.assertEqual(self.papa.post(f"{url}/restore").status_code, 404)
        photos.delete_removed()
        self.dadi.post(f"{url}/restore").raise_for_status()
        self.assertEqual(self.papa.get(f"{url}/file").status_code, 200)
        self.dadi.delete(url).raise_for_status()
        photos.delete_removed(older_than=0)
        self.assertEqual(self.dadi.post(f"{url}/restore").status_code, 404)
        self.assertFalse(any(p.exists() for p in files))

    def test_everyone_on_a_board_shares_photos(self):
        for kind in ("family", "friends"):
            host, board, links = host_with("Dadi", "Papa", type=kind)
            dadi, papa = join(links["Dadi"]), join(links["Papa"])
            url = f"/api/photos/{add(dadi, board).json()['id']}"
            for client in (host, dadi, papa):
                add(client, board).raise_for_status()
                self.assertEqual(client.get(f"{url}/file").status_code, 200)
            self.assertEqual([len(seen(c, board)) for c in (host, dadi, papa)], [4, 4, 4])
            dadi.patch(url, json={"caption": "Tea"}).raise_for_status()
            self.assertEqual(seen(papa, board)[0]["caption"], "Tea")
            for other in (host, papa, self.papa, phone()):
                self.assertEqual(other.delete(url).status_code, 404)
            for outsider in (self.papa, phone()):
                self.assertEqual((add(outsider, board).status_code, outsider.get(f"{url}/file").status_code), (404, 404))
            # Sharing a photo opens nothing else of the board, and says nothing about notes.
            self.assertEqual(papa.get(f"/api/conversations/{board}/postcards").status_code, 404)
            self.assertEqual({m["status"] for m in host.get(f"/api/conversations/{board}").json()["members"]}, {"not_recorded"})
            dadi.delete(url).raise_for_status()
            self.assertEqual(len(seen(papa, board)), 3)

    def test_strangers_and_work_boards(self):
        photo = f"/api/photos/{add(self.dadi, self.cid).json()['id']}/file"
        other_family, _, _ = host_with("Nani")
        for outsider in (phone(), other_family):
            self.assertEqual(outsider.get(photo).status_code, 404)
            self.assertEqual(add(outsider, self.cid).status_code, 404)
        host, _, _ = host_with("Dadi")
        dadi = host.get("/api/people").json()[0]["id"]
        made = host.post("/api/conversations", json={"type": "work", "title": "Feedback", "people": [{"id": dadi}], "password": "a long password"})
        made.raise_for_status()
        board = made.json()["id"]
        self.assertEqual(host.get(f"/api/conversations/{board}").status_code, 200)
        self.assertEqual(add(host, board).status_code, 404)
        self.assertEqual(seen(host, board), [])


if __name__ == "__main__":
    unittest.main()
