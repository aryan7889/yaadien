"""python -m unittest server.test_hosting   The app on a public server. It starts the real program with an empty folder."""
import http.client
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CODE = "a-made-up-first-start-code"
LARGEST = 97 * 1024 * 1024


def settings(folder, **more):
    clean = {k: v for k, v in os.environ.items() if not k.startswith("RAILWAY_") and k not in ("PUBLIC_URL", "START_CODE", "PORT", "YAADEIN_TUNNEL")}
    return {**clean, "YAADEIN_DATA": folder, "PYTHONIOENCODING": "utf-8", **more}


def refusal(folder, **more):
    done = subprocess.run([sys.executable, "-m", "server", "--server"], cwd=ROOT, env=settings(folder, **more), capture_output=True, text=True,
                          encoding="utf-8", timeout=50)
    return done.returncode, done.stderr


class Refuses(unittest.TestCase):
    def test_it_does_not_start_when_that_would_be_unsafe(self):
        with tempfile.TemporaryDirectory() as folder:
            there = {"RAILWAY_ENVIRONMENT_NAME": "production", "PORT": "1"}
            for more, words in (({**there, "START_CODE": CODE}, "volume"), ({**there, "START_CODE": CODE, "RAILWAY_VOLUME_MOUNT_PATH": "/elsewhere"}, "volume"),
                                ({**there, "RAILWAY_VOLUME_MOUNT_PATH": folder}, "START_CODE"),
                                ({**there, "RAILWAY_VOLUME_MOUNT_PATH": folder, "START_CODE": "short"}, "START_CODE")):
                code, said = refusal(folder, **more)
                self.assertEqual(code, 1)
                self.assertIn(words, said)
                self.assertNotIn(CODE, said)


class Runs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            cls.port = s.getsockname()[1]
        cls.log = tempfile.TemporaryFile()
        cls.app = subprocess.Popen([sys.executable, "-m", "server", "--server"], cwd=ROOT, stdout=cls.log, stderr=cls.log, env=settings(
            cls.folder.name, PORT=str(cls.port), START_CODE=CODE, RAILWAY_ENVIRONMENT_NAME="production", RAILWAY_PUBLIC_DOMAIN="made-up.up.railway.app",
            RAILWAY_VOLUME_MOUNT_PATH=cls.folder.name))
        for _ in range(200):
            try:
                if cls.ask("GET", "/api/health")[0] == 200:
                    return
            except OSError:
                time.sleep(0.2)
        raise RuntimeError("the app did not start")

    @classmethod
    def tearDownClass(cls):
        cls.app.terminate()
        cls.app.wait(30)
        cls.log.close()
        cls.folder.cleanup()

    @classmethod
    def ask(cls, method, path, body=None, headers=None):
        con = http.client.HTTPConnection("127.0.0.1", cls.port, timeout=20)
        try:
            con.request(method, path, body, {"X-Forwarded-Proto": "https", "Host": "made-up.up.railway.app", **(headers or {})})
            answer = con.getresponse()
            return answer.status, dict((k.lower(), v) for k, v in answer.getheaders()), answer.read().decode()
        finally:
            con.close()

    def form(self, path, cookie="", **fields):
        return self.ask("POST", path, "&".join(f"{k}={v}" for k, v in fields.items()),
                        {"Content-Type": "application/x-www-form-urlencoded", "Cookie": cookie})

    def test_the_health_check_tells_nothing(self):
        self.assertEqual(self.ask("GET", "/api/health")[2], '{"ok":true}')

    def test_the_owner_starts_with_the_code_over_https_and_links_use_the_public_address(self):
        self.assertEqual(self.form("/api/me", name="Stranger")[0], 403)
        status, headers, _ = self.form("/api/me", name="Aarav", code=CODE)
        self.assertEqual(status, 200)
        self.assertIn("secure", headers["set-cookie"].lower())
        self.assertIn("httponly", headers["set-cookie"].lower())
        status, _, said = self.ask("POST", "/api/starters/links", '{"name":"Nani"}', {"Content-Type": "application/json", "Cookie": headers["set-cookie"].split(";")[0]})
        self.assertEqual(status, 200, said)
        self.assertIn('"https://made-up.up.railway.app/start/', said)
        self.log.seek(0)
        said = self.log.read().decode()
        self.assertNotIn(CODE, said)
        self.assertNotIn("/start/", said)

    def test_pages_keep_their_address_secret(self):
        for path in ("/", "/join/made-up", "/api/nothing"):
            headers = self.ask("GET", path)[1]
            self.assertEqual((headers["referrer-policy"], headers["x-content-type-options"], headers["x-frame-options"]), ("same-origin", "nosniff", "DENY"))

    def test_a_huge_upload_is_refused_before_it_is_read(self):
        with socket.create_connection(("127.0.0.1", self.port), timeout=20) as s:  # only says that it is huge
            s.sendall(b"POST /api/me HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=b\r\nContent-Length: 90000000000\r\n\r\n--b\r\n")
            self.assertIn(b" 413 ", s.recv(200))
        with socket.create_connection(("127.0.0.1", self.port), timeout=30) as s:  # does not say how large it is
            s.sendall(b"POST /api/me HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=b\r\nTransfer-Encoding: chunked\r\n\r\n")
            start = b'--b\r\nContent-Disposition: form-data; name="photo"; filename="x"\r\n\r\n'
            piece, sent = b"0" * 1024 * 1024, 0
            s.sendall(b"%x\r\n%s\r\n" % (len(start), start))
            try:
                while sent <= LARGEST + 8 * len(piece):
                    s.sendall(b"%x\r\n%s\r\n" % (len(piece), piece))
                    sent += len(piece)
                self.assertRegex(s.recv(200), rb"^HTTP/1.1 4(00|13) ")
            except ConnectionError:
                self.assertGreaterEqual(sent, LARGEST)  # the app hung up on it, which is right too
        self.assertEqual(self.ask("GET", "/api/health")[0], 200)


if __name__ == "__main__":
    unittest.main()
