"""Running on a public server, such as Railway, instead of this computer: python -m server --server
It refuses to start when that would lose recordings or let a stranger become the owner. See docs/server.md."""
import json
import os

from server import audio, db, starters

LARGEST = audio.MAX_BYTES + 2 * 1024 * 1024  # a recording and the few words sent with it
HEADERS = [(b"referrer-policy", b"same-origin"),  # the address of a join link is secret, so other sites never see it
           (b"x-content-type-options", b"nosniff"), (b"x-frame-options", b"DENY")]


def problem():
    """Why the app must not start here, or "". """
    volume = os.environ.get("RAILWAY_VOLUME_MOUNT_PATH", "")
    if os.environ.get("RAILWAY_ENVIRONMENT_NAME") and (not volume or not db.DATA.resolve().is_relative_to(volume)):
        return f"Attach a volume at {db.DATA.as_posix()} first. Without it every recording is lost at the next update."
    db.prepare()
    with db.connect() as con:
        if starters.nobody_yet(con) and len(os.environ.get("START_CODE", "")) < 20:
            return "Set START_CODE to a secret of at least 20 characters first. Otherwise any stranger could become the owner."
    return ""


def public_address():
    """PUBLIC_URL wins, so an own web name can be used later."""
    if not os.environ.get("PUBLIC_URL") and os.environ.get("RAILWAY_PUBLIC_DOMAIN"):
        os.environ["PUBLIC_URL"] = f"https://{os.environ['RAILWAY_PUBLIC_DOMAIN']}"
    return os.environ.get("PUBLIC_URL", "")


class TooLarge(Exception):
    pass


class Guard:
    """Refuses uploads that are too large before they fill the disk, and adds HEADERS to every answer."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        taken, begun = 0, False

        async def answer(message):
            nonlocal begun
            if message["type"] == "http.response.start":
                begun = True
                message = {**message, "headers": [*message.get("headers", []), *HEADERS]}
            await send(message)

        async def body():
            nonlocal taken
            message = await receive()
            taken += len(message.get("body", b""))
            if taken > LARGEST:
                raise TooLarge
            return message

        length = dict(scope["headers"]).get(b"content-length", b"0")
        try:
            if length.isdigit() and int(length) > LARGEST:
                raise TooLarge
            await self.app(scope, body, answer)
        except TooLarge:
            if not begun:
                await answer({"type": "http.response.start", "status": 413, "headers": [(b"content-type", b"application/json"), (b"connection", b"close")]})
                await send({"type": "http.response.body", "body": json.dumps({"detail": "That file is too large."}).encode()})
