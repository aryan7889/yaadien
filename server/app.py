"""The app's server. Every endpoint checks who is asking before it answers; a "no" always looks like "not found"."""
import hashlib
import json
import os
import secrets
import socket
import threading
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints
from starlette.exceptions import HTTPException as StarletteHTTPException

from server import audio, board, cards, comparison, day, db, example, hosting, limits, live, login, photos, private, shared, sorting, starters, story, translation

COOKIE = "yaadein_device"
YEAR = 365 * 24 * 3600
MAX_AVATAR = 2 * 1024 * 1024
MAX_LIVE = 640_000  # 20 seconds of sound
DIST = Path(__file__).resolve().parent.parent / "web" / "dist"

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
Relation = Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)]
Password = Annotated[str, StringConstraints(min_length=1, max_length=200)]
Portrait = Annotated[int, Form(ge=0, le=99)]


@asynccontextmanager
async def lifespan(_):
    db.prepare()
    threading.Thread(target=story.resume_unfinished, daemon=True).start()
    threading.Thread(target=sorting.resume_unfinished, daemon=True).start()
    photos.delete_removed(older_than=0)
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(hosting.Guard)


def new_id():
    return uuid.uuid4().hex


def hashed(token):
    return hashlib.sha256(token.encode()).hexdigest()


def not_found():
    return HTTPException(404, "Not found")


def needs_invitation():
    return HTTPException(403, "You need an invitation to start conversations here. An invitation works once, for 7 days.")


@app.get("/api/health")
def health():
    """For the server that runs the app: it is up and can read its data."""
    with db.connect() as con:
        con.execute("SELECT 1 FROM people LIMIT 1").fetchone()
    return {"ok": True}


# ---------- who is asking ----------

def current_device(request: Request):
    """The device behind this request, or None for a new one."""
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    with db.connect() as con:
        return con.execute("SELECT * FROM devices WHERE token_hash = ?", (hashed(token),)).fetchone()


Device = Annotated[object, Depends(current_device)]


def ensure_device(con, device, request, response):
    if device:
        return device["id"]
    token, device_id = secrets.token_urlsafe(32), new_id()
    con.execute("INSERT INTO devices VALUES (?, ?, NULL, ?)", (device_id, hashed(token), time.time()))
    response.set_cookie(COOKIE, token, max_age=YEAR, httponly=True, samesite="lax",
                        secure=request.url.scheme == "https")
    return device_id


def own_person(device):
    """The profile of the device's owner, who can start conversations. Needed to host and to save people."""
    with db.connect() as con:
        if not device or not starters.can_start(con, device["person_id"]):
            raise needs_invitation()
    return device["person_id"]


def opened_as(con, device, conversation_id):
    """The conversation and who this device is there: the person who is logged in, or else the last one. It does not check the login."""
    row = device and con.execute(
        f"""SELECT c.*, m.id AS me, m.person_id AS my_person FROM device_members d JOIN members m ON m.id = d.member_id
           JOIN conversations c ON c.id = m.conversation_id
           WHERE d.device_id = ? AND c.id = ? ORDER BY {login.OPEN} DESC, d.opened_at DESC LIMIT 1""",
        (device["id"], conversation_id)).fetchone()
    if not row:
        raise not_found()
    return row


def as_member(con, device, conversation_id):
    """Like opened_as, and that person must be logged in here. Only a device that joined before is told so."""
    row = opened_as(con, device, conversation_id)
    if not login.is_open(con, device, row["my_person"], row["type"]):
        raise HTTPException(401, "Log in to open this.")
    login.stay(con, device, row["my_person"], row["type"])
    return row


def as_viewer(con, device, conversation_id):
    """Only for looking, never for changing or for starting work: like as_member, and for the example also anyone else. me is "" then."""
    try:
        return as_member(con, device, conversation_id)
    except HTTPException:
        row = example.shown(con, conversation_id)
        if not row:
            raise
        return {**dict(row), "me": "", "my_person": None}


def is_host(conversation):
    """Never through another person who used this device."""
    return conversation["my_person"] == conversation["host_id"]


def as_host(con, device, conversation_id):
    conversation = as_member(con, device, conversation_id)
    if not is_host(conversation):
        raise not_found()
    return conversation


def spend(member_id, kind):
    """Refuses what a visitor of a public test has no share left for. Never call it while writing to the database."""
    reached = limits.spend(member_id, kind)
    if reached:
        raise HTTPException(429, limits.PROBLEMS[reached])


def keep_file(member_id, file):
    """Stores an uploaded recording. Returns its file name."""
    spend(member_id, "recording")
    original = audio.store(file, limits.largest(member_id, audio.MAX_BYTES))
    if not original:
        limits.give_back(member_id, "recording")
        raise HTTPException(422, "This file is not a recording we can read, or it is too large.")
    return original


# ---------- people ----------

def person_json(p):
    photo = f"/api/people/{p['id']}/photo?v={Path(p['avatar_path']).stem[:8]}" if p["avatar_path"] else None
    return {"id": p["id"], "name": p["name"], "relation": p["relation"], "portrait": p["portrait"], "photo_url": photo}


def save_photo(photo):
    """The browser shrinks photos to a small JPEG first, so anything else is refused."""
    if photo is None:
        return None
    data = photo.file.read(MAX_AVATAR + 1)
    if len(data) > MAX_AVATAR or not data.startswith(b"\xff\xd8\xff"):
        raise HTTPException(422, "That photo could not be used. Try another one.")
    name = f"{new_id()}.jpg"
    (db.DATA / "avatars" / name).write_bytes(data)
    return name


@app.get("/api/me")
def get_me(device: Device):
    if not device:
        with db.connect() as con:
            return {"person": None, "suggested_name": "", "work": "new", "login": "new", "can_start": starters.open_door(con), "owner": False, "visitor": False}
    with db.connect() as con:
        can_start = starters.can_start(con, device["person_id"]) or not device["person_id"] and starters.open_door(con)
        owner, visitor = starters.is_owner(con, device), limits.is_visitor(con, device["person_id"])
        person = con.execute("SELECT * FROM people WHERE id = ?", (device["person_id"],)).fetchone()
        joined_as = con.execute(
            """SELECT p.name FROM device_members d JOIN members m ON m.id = d.member_id
               JOIN people p ON p.id = m.person_id WHERE d.device_id = ? ORDER BY d.opened_at DESC LIMIT 1""",
            (device["id"],)).fetchone()
        work, other = (login.needs(con, device, person["id"], kind) if person else "new" for kind in ("work", "memory"))
    return {"person": person_json(person) if person else None, "suggested_name": joined_as["name"] if joined_as else "", "work": work, "login": other,
            "can_start": can_start, "owner": owner, "visitor": visitor}


@app.post("/api/me")
def set_me(request: Request, response: Response, device: Device, name: Annotated[Name, Form()],
           portrait: Portrait = 0, photo: Annotated[UploadFile | None, File()] = None, code: Annotated[str, Form(max_length=200)] = ""):
    """code: from an invitation. Only someone new needs it, someone who was stopped, or a visitor who gets rid of the limits."""
    with db.connect() as con:
        person_id = device["person_id"] if device else None
        can = bool(person_id) and starters.can_start(con, person_id)
        role = "" if can and not (code and limits.is_visitor(con, person_id)) else starters.may_begin(con, code, stopped=bool(person_id))
        if not role and not can:
            raise needs_invitation()
        avatar = save_photo(photo)
        device_id = ensure_device(con, device, request, response)
        if person_id:
            con.execute("UPDATE people SET name = ?, portrait = ?, avatar_path = COALESCE(?, avatar_path) WHERE id = ?",
                        (name, portrait, avatar, person_id))
        else:
            person_id = new_id()
            con.execute("INSERT INTO people (id, created_by, name, avatar_path, portrait, created_at) VALUES (?,?,?,?,?,?)",
                        (person_id, person_id, name, avatar, portrait, time.time()))
            con.execute("UPDATE devices SET person_id = ? WHERE id = ?", (person_id, device_id))
        if role:
            starters.add(con, person_id, role)
        return person_json(con.execute("SELECT * FROM people WHERE id = ?", (person_id,)).fetchone())


# ---------- who can start conversations. Only for an owner of the app ----------

class Invitation(BaseModel):
    name: Name


def as_owner(device: Device):
    with db.connect() as con:
        if not starters.is_owner(con, device):
            raise not_found()


@app.get("/api/starters", dependencies=[Depends(as_owner)])
def list_starters(device: Device):
    with db.connect() as con:
        rows = con.execute("""SELECT p.*, s.owner, (SELECT count(*) FROM conversations WHERE host_id = p.id) AS conversations
                              FROM starters s JOIN people p ON p.id = s.person_id ORDER BY s.owner DESC, p.created_at""").fetchall()
        return {"people": [{"id": p["id"], "name": p["name"], "owner": bool(p["owner"]), "conversations": p["conversations"], "since": p["created_at"]}
                           for p in rows], "links": starters.waiting(con), "anyone": starters.anyone(), "today": limits.today(con),
                "example": (example.shown(con) or {"id": None})["id"], "choices": example.choices(con, device["person_id"])}


@app.post("/api/starters/links", dependencies=[Depends(as_owner)])
def invite_starter(body: Invitation, request: Request):
    with db.connect() as con:
        return {"url": f"{link_base(request)}/start#{starters.invite(con, body.name)}"}  # as in the join link


@app.delete("/api/starters/links/{link_id}", dependencies=[Depends(as_owner)])
def cancel_invitation(link_id: str):
    with db.connect() as con:
        if not starters.cancel(con, link_id):
            raise not_found()
    return {"done": True}


@app.delete("/api/starters/{person_id}", dependencies=[Depends(as_owner)])
def stop_starter(person_id: str):
    with db.connect() as con:
        if not starters.stop(con, person_id):
            raise not_found()
    return {"done": True}


# ---------- the example that anyone may look at ----------

class Example(BaseModel):
    id: str | None


@app.get("/api/example")
def get_example():
    with db.connect() as con:
        row = example.shown(con)
    return {"id": row["id"] if row else None}


@app.put("/api/example", dependencies=[Depends(as_owner)])
def choose_example(body: Example, device: Device):
    """The page asks first, because then everyone on the internet can hear the people in it."""
    with db.connect() as con:
        if body.id is not None and body.id not in {c["id"] for c in example.choices(con, device["person_id"])}:
            raise not_found()
        example.choose(con, body.id)
    return {"id": body.id}


@app.get("/api/people")
def list_people(device: Device):
    me = own_person(device)
    with db.connect() as con:
        rows = con.execute("SELECT * FROM people WHERE created_by = ? AND id != ? ORDER BY created_at, rowid", (me, me)).fetchall()
    return [{**person_json(p), "other_names": json.loads(p["other_names"])} for p in rows]


@app.post("/api/people")
def add_person(device: Device, name: Annotated[Name, Form()], relation: Annotated[Relation, Form()] = "",
               portrait: Portrait = 0, photo: Annotated[UploadFile | None, File()] = None):
    me = own_person(device)
    avatar, person_id = save_photo(photo), new_id()
    with db.connect() as con:
        con.execute(
            "INSERT INTO people (id, created_by, name, relation, avatar_path, portrait, created_at) VALUES (?,?,?,?,?,?,?)",
            (person_id, me, name, relation, avatar, portrait, time.time()))
        person = con.execute("SELECT * FROM people WHERE id = ?", (person_id,)).fetchone()
    return {**person_json(person), "other_names": []}


@app.get("/api/people/{person_id}/photo")
def get_photo(person_id: str, device: Device):
    """Only for whoever saved this person and for people in a conversation with them. In the example, for anyone."""
    with db.connect() as con:
        public = example.has(con, person_id)
        if not device and not public:
            raise not_found()
        row = con.execute(
            f"""SELECT avatar_path FROM people p WHERE p.id = :person AND avatar_path IS NOT NULL AND (
                 :public OR p.created_by = :me OR EXISTS (
                   SELECT 1 FROM members theirs JOIN members mine ON mine.conversation_id = theirs.conversation_id
                   JOIN device_members d ON d.member_id = mine.id JOIN conversations c ON c.id = mine.conversation_id
                   WHERE theirs.person_id = p.id AND d.device_id = :device AND {login.OPEN.replace('m.person_id', 'mine.person_id')}))""",
            {"person": person_id, "public": public, "me": device and device["person_id"], "device": device and device["id"]}).fetchone()
    if not row:
        raise not_found()
    return FileResponse(db.DATA / "avatars" / row["avatar_path"], media_type="image/jpeg",
                        headers={"Cache-Control": "private, max-age=86400"})


# ---------- conversations ----------

class PersonChoice(BaseModel):
    id: str
    other_names: list[Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)]] | None = None


class NewConversation(BaseModel):
    type: Literal["memory", "day", "family", "friends", "work"]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    question: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] = ""
    people: list[PersonChoice]
    password: Password | None = None  # mine, unless I am logged in


def link_base(request):
    """Links must open on other phones, where "localhost" would mean the phone itself."""
    if os.environ.get("PUBLIC_URL"):
        return os.environ["PUBLIC_URL"].rstrip("/")
    if request.url.hostname not in ("localhost", "127.0.0.1", "::1"):
        return f"{request.url.scheme}://{request.url.netloc}"
    if os.environ.get("YAADEIN_TUNNEL"):  # only the tunnel reaches this app, so a Wi-Fi address would not open
        raise HTTPException(503, "The web address for links is not ready yet. Wait a few seconds and try again.")
    port = request.scope["server"][1]
    return f"http://{lan_address()}:{port}"


def lan_address():
    """This computer's address on the Wi-Fi. Connecting a UDP socket picks the route but sends nothing."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))
            return s.getsockname()[0]
        except OSError:
            return "127.0.0.1"


def give_link(con, request, member_id):
    """Make a private link. It can be read only now; afterwards only its hash exists."""
    token = secrets.token_urlsafe(24)
    con.execute("UPDATE members SET join_token_hash = ? WHERE id = ?", (hashed(token), member_id))
    name = con.execute("SELECT p.name FROM members m JOIN people p ON p.id = m.person_id WHERE m.id = ?",
                       (member_id,)).fetchone()["name"]
    # Browsers send nothing after the # to any server, so the secret is in no log, also not in the log of a host like Railway.
    return {"member_id": member_id, "name": name, "url": f"{link_base(request)}/join#{token}"}


def add_member(con, conversation, choice):
    person = con.execute("SELECT id FROM people WHERE id = ? AND created_by = ? AND id != created_by",
                         (choice.id, conversation["host_id"])).fetchone()
    if not person:
        raise HTTPException(422, "One of these people is not in your saved people.")
    if choice.other_names is not None:
        names = [n for n in choice.other_names if n]
        con.execute("UPDATE people SET other_names = ? WHERE id = ?", (json.dumps(names, ensure_ascii=False), choice.id))
    member_id = new_id()
    con.execute("INSERT INTO members (id, conversation_id, person_id) VALUES (?, ?, ?)",
                (member_id, conversation["id"], choice.id))
    return member_id


def conversation_json(con, c):
    members = con.execute(
        """SELECT p.*, m.id AS member_id, m.joined_at, r.id AS recording_id, r.status AS recording_status,
             r.duration_sec, r.error, r.playback_path, r.edited FROM members m JOIN people p ON p.id = m.person_id
           LEFT JOIN recordings r ON r.id = (
             SELECT id FROM recordings WHERE member_id = m.id ORDER BY created_at DESC LIMIT 1)
           WHERE m.conversation_id = ? ORDER BY m.rowid""", (c["id"],)).fetchall()
    compared = comparison.status(con, c["id"])
    # On a board and in Our Day nobody may learn that someone else has recorded. Those recordings have their own endpoints.
    open_to_all = c["type"] == "memory"
    return {
        "id": c["id"], "type": c["type"], "title": c["title"], "question": c["question"],
        "status": {"comparing": "processing", "ready": "ready"}.get(compared, c["status"]), "comparison": compared,
        "created_at": c["created_at"], "me": c["me"], "is_host": is_host(c),
        "locked": False, "public": c["type"] == "memory" and example.shown(con, c["id"]) is not None, "limits": limits.left(con, c["me"]),
        "members": [{"id": m["member_id"], "person": person_json(m), "joined": m["joined_at"] is not None,
                     "status": "not_recorded" if not open_to_all
                     else "recording" if live.is_recording(m["member_id"]) else m["recording_status"] or "not_recorded",
                     "recording": {"id": m["recording_id"], "status": m["recording_status"], "error": m["error"],
                                   "duration_sec": m["duration_sec"], "playable": m["playback_path"] is not None,
                                   "can_retry": m["recording_status"] in ("failed", "saved") and m["error"] not in story.FINAL,
                                   "edited": bool(m["edited"])}
                     if m["recording_id"] and open_to_all else None}
                    for m in members],
        "photos": photos.listed(con, c["id"]) if c["type"] in photos.ON else []}


def locked_json(con, c):
    """A work board in the list of someone who is not logged in: its title and their own name, so they can find it again."""
    me = con.execute("SELECT * FROM people WHERE id = ?", (c["my_person"],)).fetchone()
    return {"id": c["id"], "type": c["type"], "title": c["title"], "question": "", "status": c["status"], "comparison": "none",
            "created_at": c["created_at"], "me": c["me"], "is_host": False, "locked": True, "public": False, "limits": None, "photos": [],
            "members": [{"id": c["me"], "person": {**person_json(me), "photo_url": None}, "joined": True, "status": "not_recorded", "recording": None}]}


@app.get("/api/conversations")
def list_conversations(device: Device):
    if not device:
        return []
    with db.connect() as con:
        ids = con.execute(
            """SELECT DISTINCT c.id, c.created_at FROM device_members d JOIN members m ON m.id = d.member_id
               JOIN conversations c ON c.id = m.conversation_id WHERE d.device_id = ? ORDER BY c.created_at DESC""",
            (device["id"],)).fetchall()
        found = [opened_as(con, device, row["id"]) for row in ids]
        return [conversation_json(con, c) if login.is_open(con, device, c["my_person"], c["type"])
                else locked_json(con, c) for c in found]


@app.post("/api/conversations")
def create_conversation(body: NewConversation, request: Request, device: Device):
    me = own_person(device)
    if len({p.id for p in body.people}) != len(body.people) or not body.people:
        raise HTTPException(422, "Choose at least one other person.")
    now, conversation = time.time(), {"id": new_id(), "host_id": me}
    with db.connect() as con:
        problem = "" if login.is_open(con, device, me, body.type) else \
            login.enter(con, device["id"], me, body.password) if body.password else "This needs your password."
    if problem:  # raised here, so that a wrong try is counted
        raise HTTPException(422, problem)
    with db.connect() as con:
        con.execute("INSERT INTO conversations (id, host_id, type, title, question, created_at) VALUES (?,?,?,?,?,?)",
                    (conversation["id"], me, body.type, body.title, body.question, now))
        host_member = new_id()
        con.execute("INSERT INTO members (id, conversation_id, person_id, joined_at) VALUES (?,?,?,?)",
                    (host_member, conversation["id"], me, now))
        con.execute("INSERT INTO device_members VALUES (?, ?, ?)", (device["id"], host_member, now))
        links = [give_link(con, request, add_member(con, conversation, p)) for p in body.people]
    return {"id": conversation["id"], "links": links}


@app.get("/api/conversations/{conversation_id}")
def get_conversation(conversation_id: str, device: Device):
    with db.connect() as con:
        return conversation_json(con, as_viewer(con, device, conversation_id))


@app.post("/api/conversations/{conversation_id}/members")
def add_to_conversation(conversation_id: str, body: PersonChoice, request: Request, device: Device):
    with db.connect() as con:
        conversation = as_host(con, device, conversation_id)
        if not starters.can_start(con, conversation["host_id"]):
            raise needs_invitation()
        if con.execute("SELECT 1 FROM members WHERE conversation_id = ? AND person_id = ?",
                       (conversation_id, body.id)).fetchone():
            raise HTTPException(409, "This person is already here.")
        return give_link(con, request, add_member(con, conversation, body))


@app.post("/api/members/{member_id}/link")
def renew_link(member_id: str, request: Request, device: Device, forget: bool = False):
    """A new private link for one person. The old one stops working. forget: they also choose a new password."""
    with db.connect() as con:
        member = con.execute("SELECT conversation_id, person_id FROM members WHERE id = ?", (member_id,)).fetchone()
        if not member:
            raise not_found()
        conversation = as_host(con, device, member["conversation_id"])
        if forget:
            if member["person_id"] == conversation["host_id"]:
                raise not_found()
            login.forget(con, member["person_id"])
        return give_link(con, request, member_id)


class Login(BaseModel):
    password: Password


class LoginAgain(Login):
    member_id: str | None = None  # who, on a device that several people use


def member_of(con, token):
    member = con.execute(
        """SELECT m.id, m.conversation_id, m.person_id, c.host_id, c.type, c.title FROM members m
           JOIN conversations c ON c.id = m.conversation_id WHERE m.join_token_hash = ?""",
        (hashed(token),)).fetchone()
    if not member:
        raise not_found()
    return member


class Link(BaseModel):
    token: Annotated[str, StringConstraints(max_length=200)]  # in the request and never in its address, which may be logged


class LinkLogin(Link, Login):
    pass


@app.post("/api/join/login")
def join_with_password(body: LinkLogin, request: Request, response: Response, device: Device):
    """The first password someone gives becomes theirs."""
    with db.connect() as con:
        member = member_of(con, body.token)
        device_id = ensure_device(con, device, request, response)
        problem = login.enter(con, device_id, member["person_id"], body.password)
        device = con.execute("SELECT * FROM devices WHERE id = ?", (device_id,)).fetchone()
    if problem:
        # The new device's cookie is lost with this answer, which is fine: it has opened nothing.
        raise HTTPException(422, problem)
    return let_in(member, request, response, device)


def people_here(con, device, conversation_id):
    """Everyone who opened this conversation on this device, the last one first."""
    return con.execute("""SELECT m.id AS member_id, m.person_id, p.name FROM device_members d JOIN members m ON m.id = d.member_id
                          JOIN people p ON p.id = m.person_id WHERE d.device_id = ? AND m.conversation_id = ?
                          ORDER BY d.opened_at DESC, d.rowid DESC""", (device["id"], conversation_id)).fetchall()


@app.get("/api/conversations/{conversation_id}/login")
def who_logs_in(conversation_id: str, device: Device):
    """For the login page of a device that opened this conversation before."""
    with db.connect() as con:
        c = opened_as(con, device, conversation_id)
        return {"title": c["title"], "type": c["type"], "people": [
            {"member_id": p["member_id"], "name": p["name"], "state": login.state(con, p["person_id"])} for p in people_here(con, device, conversation_id)]}


@app.post("/api/conversations/{conversation_id}/login")
def login_again(conversation_id: str, body: LoginAgain, device: Device):
    """For a device that opened this conversation before."""
    with db.connect() as con:
        opened_as(con, device, conversation_id)
        who = next((p for p in people_here(con, device, conversation_id) if body.member_id in (None, p["member_id"])), None)
        if not who or login.state(con, who["person_id"]) == "link":
            raise not_found()
        problem = login.enter(con, device["id"], who["person_id"], body.password)
        if not problem:
            con.execute("UPDATE device_members SET opened_at = ? WHERE device_id = ? AND member_id = ?", (time.time(), device["id"], who["member_id"]))
    if problem:
        raise HTTPException(422, problem)
    return {"conversation_id": conversation_id}


@app.post("/api/logout")
def logout(device: Device):
    if device:
        with db.connect() as con:
            login.leave(con, device["id"])
    return {"done": True}


@app.post("/api/join")
def join(body: Link, request: Request, response: Response, device: Device):
    with db.connect() as con:
        member = member_of(con, body.token)
        if not login.is_open(con, device, member["person_id"], member["type"]):
            name = con.execute("SELECT name FROM people WHERE id = ?", (member["person_id"],)).fetchone()["name"]
            return {"conversation_id": None, "login": {"name": name, "title": member["title"], "type": member["type"],
                                                        "new": not login.has_password(con, member["person_id"])}}
    return let_in(member, request, response, device)


def let_in(member, request, response, device):
    now = time.time()
    with db.connect() as con:
        device_id = ensure_device(con, device, request, response)
        con.execute("""INSERT INTO device_members VALUES (?, ?, ?)
                       ON CONFLICT DO UPDATE SET opened_at = excluded.opened_at""", (device_id, member["id"], now))
        con.execute("UPDATE members SET joined_at = COALESCE(joined_at, ?) WHERE id = ?", (now, member["id"]))
        if member["person_id"] == member["host_id"]:
            # The host on a second device: their saved people come along.
            con.execute("UPDATE devices SET person_id = COALESCE(person_id, ?) WHERE id = ?", (member["person_id"], device_id))
    return {"conversation_id": member["conversation_id"], "login": None}


# ---------- recordings of a memory conversation ----------

class Correction(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


def as_storyteller(con, device, conversation_id, look=False):
    """Like as_member, but never for a board: its notes are private and get their own endpoints. look: see as_viewer."""
    conversation = (as_viewer if look else as_member)(con, device, conversation_id)
    if conversation["type"] != "memory":
        raise not_found()
    return conversation


def recording_for(con, device, recording_id, own):
    """A recording this device may play, or, with own, one it may change."""
    row = con.execute("""SELECT r.*, m.conversation_id FROM recordings r JOIN members m ON m.id = r.member_id
                         WHERE r.id = ?""", (recording_id,)).fetchone()
    if not row:
        raise not_found()
    conversation = as_storyteller(con, device, row["conversation_id"], look=not own)
    if own and conversation["me"] != row["member_id"]:
        raise not_found()
    return row


def storyteller(conversation_id: str, device: Device):
    with db.connect() as con:
        return as_storyteller(con, device, conversation_id)["me"]


def known_language(language: str = "auto"):
    if language not in live.LANGUAGES:
        raise HTTPException(422, "This language is not supported.")
    return language


@app.post("/api/conversations/{conversation_id}/live")
async def live_words(request: Request, member_id: Annotated[str, Depends(storyteller)],
                     language: Annotated[str, Depends(known_language)], state: Literal["on", "paused", "end"] = "on"):
    """Raw sound in (16 kHz, 16-bit, mono), words out. Called a few times a second while recording."""
    return await hear(request, member_id, language, state)


async def hear(request, member_id, language, state):
    pcm = b""
    async for piece in request.stream():
        pcm += piece
        if len(pcm) > MAX_LIVE:
            raise HTTPException(413, "Too much sound at once.")
    if state == "paused":
        live.rest(member_id)
    if state == "on" and pcm and limits.spend(member_id, "live", len(pcm) / 32_000):  # the recording itself goes on
        live.rest(member_id)
        return {**live.hear(member_id, language, b"", False), "available": False}
    return live.hear(member_id, language, pcm[:len(pcm) // 2 * 2] if state == "on" else b"", state == "end")


class Said(BaseModel):
    said: str = Field(max_length=6000)
    asked: list[Annotated[str, Field(max_length=300)]] = Field(default=[], max_length=10)


@app.post("/api/conversations/{conversation_id}/question")
def saathis_question(member_id: Annotated[str, Depends(storyteller)], body: Said):
    """One question about what this person just said, or none. It gets nothing but their own words and keeps nothing."""
    if limits.spend(member_id, "question"):
        return {"question": None}
    return {"question": live.question(member_id, body.said, body.asked)}


@app.post("/api/conversations/{conversation_id}/recordings")
def save_recording(conversation_id: str, jobs: BackgroundTasks, member_id: Annotated[str, Depends(storyteller)],
                   language: Annotated[str, Depends(known_language)], file: Annotated[UploadFile, File()]):
    original = keep_file(member_id, file)
    with db.connect() as con:
        recording_id = audio.add(con, member_id, original, language)
    jobs.add_task(story.process, recording_id)
    return {"id": recording_id}


@app.post("/api/recordings/{recording_id}/retry")
def retry_recording(recording_id: str, jobs: BackgroundTasks, device: Device):
    with db.connect() as con:
        member_id = recording_for(con, device, recording_id, own=True)["member_id"]
    spend(member_id, "extra")
    with db.connect() as con:
        if con.execute("UPDATE recordings SET status = 'processing', error = NULL WHERE id = ? "
                       "AND (status IN ('failed', 'saved') OR status = 'ready' AND edited)",
                       (recording_id,)).rowcount:
            jobs.add_task(story.process, recording_id)
    return {"id": recording_id}


@app.delete("/api/recordings/{recording_id}")
def delete_recording(recording_id: str, jobs: BackgroundTasks, device: Device):
    """Deletes this person's story completely, with any older version still waiting to be replaced."""
    with db.connect() as con:
        row = recording_for(con, device, recording_id, own=True)
        rows = con.execute("SELECT * FROM recordings WHERE member_id = ?", (row["member_id"],)).fetchall()
        con.execute("DELETE FROM recordings WHERE member_id = ?", (row["member_id"],))
    for r in rows:
        audio.remove(r)
    jobs.add_task(comparison.when_everyone_is_ready, row["conversation_id"])
    return {"deleted": True}


@app.get("/api/recordings/{recording_id}/audio")
def play_recording(recording_id: str, device: Device):
    with db.connect() as con:
        row = recording_for(con, device, recording_id, own=False)
    if not row["playback_path"]:
        raise not_found()
    return FileResponse(audio.folder() / row["playback_path"], media_type="audio/mpeg",
                        headers={"Cache-Control": "private, no-cache"})


@app.get("/api/recordings/{recording_id}/points")
def get_points(recording_id: str, device: Device):
    """The title, the points and everything that was heard. Each point names its speaker by member id."""
    with db.connect() as con:
        row = recording_for(con, device, recording_id, own=False)
        points = con.execute("SELECT * FROM points WHERE recording_id = ? ORDER BY position", (recording_id,)).fetchall()
        heard = con.execute("SELECT id, number, text, start_sec, end_sec FROM sentences WHERE recording_id = ? ORDER BY number",
                            (recording_id,)).fetchall()
    return {"title": row["title"], "edited": bool(row["edited"]), "sentences": [dict(s) for s in heard],
            "points": [{"id": p["id"], "member_id": row["member_id"], "text": p["text"], "start_sec": p["start_sec"],
                        "end_sec": p["end_sec"], "clip_url": f"/api/points/{p['id']}/clip"} for p in points]}


@app.patch("/api/sentences/{sentence_id}")
def correct_sentence(sentence_id: str, body: Correction, device: Device):
    """The speaker corrects what was heard. The voice stays as it is, and so does the sentence's place in it."""
    with db.connect() as con:
        sentence = con.execute("SELECT recording_id FROM sentences WHERE id = ?", (sentence_id,)).fetchone()
        if not sentence:
            raise not_found()
        if recording_for(con, device, sentence["recording_id"], own=True)["status"] == "processing":
            raise HTTPException(409, "Your story is being prepared. Correct it when that is done.")
        con.execute("UPDATE sentences SET text = ? WHERE id = ?", (body.text, sentence_id))
        con.execute("UPDATE recordings SET edited = 1 WHERE id = ?", (sentence["recording_id"],))
    return {"id": sentence_id}


@app.get("/api/points/{point_id}/clip")
def play_point(point_id: str, device: Device):
    with db.connect() as con:
        point = con.execute("SELECT recording_id, clip_path FROM points WHERE id = ?", (point_id,)).fetchone()
        if not point:
            raise not_found()
        recording_for(con, device, point["recording_id"], own=False)
    return FileResponse(db.DATA / "clips" / point["clip_path"], media_type="audio/mpeg",
                        headers={"Cache-Control": "private, no-cache"})


# ---------- notes on a board. Only their speaker can see them ----------

def as_speaker(con, device, conversation_id):
    """Like as_member, but only for boards. On a work board only the manager records and sees notes."""
    conversation = as_member(con, device, conversation_id)
    if conversation["type"] not in ("family", "friends", "work") or conversation["type"] == "work" and not is_host(conversation):
        raise not_found()
    return conversation


def board_speaker(conversation_id: str, device: Device):
    with db.connect() as con:
        return as_speaker(con, device, conversation_id)["me"]


def note_for(con, device, recording_id):
    """A note this device's person recorded. For everyone else, the host included, it does not exist."""
    row = con.execute("""SELECT r.*, m.conversation_id, m.person_id, c.type FROM recordings r JOIN members m ON m.id = r.member_id
                         JOIN conversations c ON c.id = m.conversation_id WHERE r.id = ?""", (recording_id,)).fetchone()
    if not row or as_speaker(con, device, row["conversation_id"])["me"] != row["member_id"]:
        raise not_found()
    return row


def line_for(con, device, line_id):
    line = con.execute("SELECT * FROM board_lines WHERE id = ?", (line_id,)).fetchone()
    if not line:
        raise not_found()
    return line, note_for(con, device, line["recording_id"])


@app.post("/api/boards/{conversation_id}/live")
async def live_note_words(request: Request, member_id: Annotated[str, Depends(board_speaker)],
                          language: Annotated[str, Depends(known_language)], state: Literal["on", "paused", "end"] = "on"):
    return await hear(request, member_id, language, state)


@app.get("/api/boards/{conversation_id}/notes")
def get_notes(member_id: Annotated[str, Depends(board_speaker)]):
    """My own notes. It never says whether anyone else has recorded one."""
    with db.connect() as con:
        return sorting.notes(con, member_id)


@app.post("/api/boards/{conversation_id}/notes")
def save_note(jobs: BackgroundTasks, member_id: Annotated[str, Depends(board_speaker)],
              language: Annotated[str, Depends(known_language)], file: Annotated[UploadFile, File()]):
    """A new note. The ones before it stay."""
    original = keep_file(member_id, file)
    with db.connect() as con:
        recording_id = audio.add(con, member_id, original, language)
    jobs.add_task(sorting.process, recording_id)
    return {"id": recording_id}


@app.get("/api/notes/{recording_id}/lines")
def get_lines(recording_id: str, device: Device):
    with db.connect() as con:
        note_for(con, device, recording_id)
        return sorting.lines(con, recording_id)


@app.get("/api/notes/{recording_id}/audio")
def play_note(recording_id: str, device: Device):
    with db.connect() as con:
        row = note_for(con, device, recording_id)
    if not row["playback_path"]:
        raise not_found()
    return FileResponse(audio.folder() / row["playback_path"], media_type="audio/mpeg",
                        headers={"Cache-Control": "private, no-store"})


@app.post("/api/notes/{recording_id}/retry")
def retry_note(recording_id: str, jobs: BackgroundTasks, device: Device):
    with db.connect() as con:
        member_id = note_for(con, device, recording_id)["member_id"]
    spend(member_id, "extra")
    with db.connect() as con:
        if con.execute("UPDATE recordings SET status = 'processing', error = NULL WHERE id = ? AND status = 'failed'",
                       (recording_id,)).rowcount:
            jobs.add_task(sorting.process, recording_id)
    return {"id": recording_id}


@app.delete("/api/notes/{recording_id}")
def delete_note(recording_id: str, device: Device):
    """The note, its lines and its clips are gone for everyone."""
    with db.connect() as con:
        row = note_for(con, device, recording_id)
        con.execute("DELETE FROM recordings WHERE id = ?", (recording_id,))
    audio.remove(row)
    return {"deleted": True}


class Receivers(BaseModel):
    people: list[str]


@app.patch("/api/lines/{line_id}")
def move_line(line_id: str, body: Receivers, jobs: BackgroundTasks, device: Device):
    """The speaker chooses who has a line: some people, everyone or, with an empty list, nobody. It disappears from the
    cards of everyone else at once. It also arrives at once, but on a work board only with Send all."""
    with db.connect() as con:
        line, note = line_for(con, device, line_id)
        everyone = sorting.receivers(con, note["conversation_id"], note["person_id"])
        if not set(body.people) <= set(everyone):
            raise HTTPException(422, "Choose people who are on this board.")
        if note["type"] == "work":
            private.plan(con, line, body.people)
        else:
            private.give(con, line, body.people, everyone)
    if not limits.spend(note["member_id"], "extra"):  # a card works without a picture
        jobs.add_task(private.design, note["id"])
    return {"id": line_id}


class Checked(BaseModel):
    cards: dict[str, list[str]] = {}  # {person id: line ids}


@app.post("/api/notes/{recording_id}/send")
def send_note(recording_id: str, jobs: BackgroundTasks, device: Device, body: Checked = Checked()):
    """Send all: on a work board nothing reaches anyone before this. The manager's screen names every line it showed for every person,
    and only exactly that is sent. On other boards it sends notes from before there were cards."""
    with db.connect() as con:
        note = note_for(con, device, recording_id)
        if note["type"] == "work" and (note["status"] != "ready" or not body.cards
                                       or {p: set(ids) for p, ids in body.cards.items()} != private.waiting(con, recording_id)):
            raise HTTPException(409, "The cards have changed since you checked them. Check them again.")
        private.send(con, recording_id, sorting.receivers(con, note["conversation_id"], note["person_id"]))
    if not limits.spend(note["member_id"], "extra"):
        jobs.add_task(private.design, recording_id)
    return {"id": recording_id}


@app.get("/api/lines/{line_id}/clip")
def play_line(line_id: str, device: Device):
    """For the speaker, for whoever has the line, and for the board when its owner shared the card."""
    with db.connect() as con:
        if private.may_hear(con, device, line_id):
            line = con.execute("SELECT clip_path FROM board_lines WHERE id = ?", (line_id,)).fetchone()
        else:
            line, _ = line_for(con, device, line_id)
    return FileResponse(db.DATA / "clips" / line["clip_path"], media_type="audio/mpeg", headers={"Cache-Control": "private, no-store"})


# ---------- Our Day: each speaker chooses who can hear a story. The rules are in day.py ----------

def as_teller(con, device, conversation_id):
    """Like as_member, but only for Our Day."""
    conversation = as_member(con, device, conversation_id)
    if conversation["type"] != "day":
        raise not_found()
    return conversation


def teller(conversation_id: str, device: Device):
    with db.connect() as con:
        return as_teller(con, device, conversation_id)["me"]


def day_story_for(con, device, recording_id, own):
    """A story this device's person may hear, or, with own, one they told. For everyone else, the host included, it does not exist."""
    row = con.execute("""SELECT r.*, m.conversation_id FROM recordings r JOIN members m ON m.id = r.member_id
                         WHERE r.id = ?""", (recording_id,)).fetchone()
    if not row:
        raise not_found()
    me = as_teller(con, device, row["conversation_id"])["me"]
    if me != row["member_id"] and (own or not day.may_hear(con, me, recording_id)):
        raise not_found()
    return row


def chosen_listeners(con, conversation_id, me, everyone, listeners):
    """The choice must be clear: everyone, or at least one other person who is here."""
    if everyone == bool(listeners) or not set(listeners) <= day.others(con, conversation_id, me):
        raise HTTPException(422, "Choose who can hear this.")


@app.post("/api/days/{conversation_id}/live")
async def live_day_words(request: Request, member_id: Annotated[str, Depends(teller)],
                         language: Annotated[str, Depends(known_language)], state: Literal["on", "paused", "end"] = "on"):
    return await hear(request, member_id, language, state)


@app.get("/api/days/{conversation_id}/stories")
def get_day_stories(member_id: Annotated[str, Depends(teller)], conversation_id: str):
    """My own stories and the ones I may hear, newest first."""
    with db.connect() as con:
        return day.stories(con, conversation_id, member_id)


@app.post("/api/days/{conversation_id}/stories")
def save_day_story(conversation_id: str, jobs: BackgroundTasks, member_id: Annotated[str, Depends(teller)],
                   language: Annotated[str, Depends(known_language)], file: Annotated[UploadFile, File()],
                   everyone: Annotated[bool, Form()] = False, listeners: Annotated[list[str], Form()] = []):
    """A new story. The ones before it stay. It is saved together with who can hear it, never without."""
    with db.connect() as con:
        chosen_listeners(con, conversation_id, member_id, everyone, listeners)
    original = keep_file(member_id, file)
    with db.connect() as con:
        recording_id = audio.add(con, member_id, original, language)
        day.open_to(con, recording_id, everyone, listeners)
    jobs.add_task(story.process, recording_id)
    return {"id": recording_id}


class Listeners(BaseModel):
    everyone: bool = False
    listeners: list[str] = []


@app.put("/api/day-stories/{recording_id}/listeners")
def change_listeners(recording_id: str, body: Listeners, device: Device):
    """Only the speaker can change who hears a story. For anyone left out it is gone at once."""
    with db.connect() as con:
        row = day_story_for(con, device, recording_id, own=True)
        chosen_listeners(con, row["conversation_id"], row["member_id"], body.everyone, body.listeners)
        day.open_to(con, recording_id, body.everyone, body.listeners)
    return {"id": recording_id}


@app.post("/api/day-stories/{recording_id}/retry")
def retry_day_story(recording_id: str, jobs: BackgroundTasks, device: Device):
    with db.connect() as con:
        member_id = day_story_for(con, device, recording_id, own=True)["member_id"]
    spend(member_id, "extra")
    with db.connect() as con:
        if con.execute("UPDATE recordings SET status = 'processing', error = NULL WHERE id = ? AND status = 'failed'",
                       (recording_id,)).rowcount:
            jobs.add_task(story.process, recording_id)
    return {"id": recording_id}


@app.delete("/api/day-stories/{recording_id}")
def delete_day_story(recording_id: str, device: Device):
    """This one story is gone for everyone. The speaker's other stories stay."""
    with db.connect() as con:
        row = day_story_for(con, device, recording_id, own=True)
        con.execute("DELETE FROM recordings WHERE id = ?", (recording_id,))
    audio.remove(row)
    return {"deleted": True}


@app.get("/api/day-stories/{recording_id}/audio")
def play_day_story(recording_id: str, device: Device):
    with db.connect() as con:
        row = day_story_for(con, device, recording_id, own=False)
    if not row["playback_path"]:
        raise not_found()
    return FileResponse(audio.folder() / row["playback_path"], media_type="audio/mpeg", headers={"Cache-Control": "private, no-store"})


@app.get("/api/day-points/{point_id}/clip")
def play_day_point(point_id: str, device: Device):
    with db.connect() as con:
        point = con.execute("SELECT recording_id, clip_path FROM points WHERE id = ?", (point_id,)).fetchone()
        if not point:
            raise not_found()
        day_story_for(con, device, point["recording_id"], own=False)
    return FileResponse(db.DATA / "clips" / point["clip_path"], media_type="audio/mpeg", headers={"Cache-Control": "private, no-store"})


# ---------- private cards ----------

@app.get("/api/me/cards")
def get_inbox(device: Device):
    """My private cards, and the cards others shared with a board I am on."""
    with db.connect() as con:
        return private.inbox(con, device, person_json)


@app.get("/api/cards/{card_id}")
def get_card(card_id: str, device: Device):
    with db.connect() as con:
        found = private.card(con, device, card_id, person_json)
    if not found:
        raise not_found()
    return found


@app.post("/api/cards/{card_id}/share")
@app.delete("/api/cards/{card_id}/share")
def share_card(card_id: str, request: Request, device: Device):
    """The receiver lets the whole board open this card, or stops that."""
    with db.connect() as con:
        if not private.share(con, device, card_id, request.method == "POST"):
            raise not_found()
    return {"id": card_id}


# ---------- postcards of a memory conversation ----------

@app.get("/api/conversations/{conversation_id}/postcards")
def get_postcards(conversation_id: str, device: Device):
    """Everyone's personal postcard. All members can see all of them."""
    with db.connect() as con:
        as_storyteller(con, device, conversation_id, look=True)
        return cards.personal(con, conversation_id)


@app.get("/api/conversations/{conversation_id}/words")
def get_words(conversation_id: str, language: str, jobs: BackgroundTasks, device: Device):
    """The words of the postcards and the comparison in another language: {original: translation}. Asking starts the work."""
    with db.connect() as con:
        me = as_storyteller(con, device, conversation_id, look=True)["me"]
        if language not in translation.LANGUAGES:
            raise HTTPException(422, "This language is not supported.")
        found, start = translation.words(con, conversation_id, language)
    if start and (not me or limits.spend(me, "extra")):  # no new work for people who only look, or beyond a visitor's share
        return {**found, "state": "failed"}
    if start:
        jobs.add_task(translation.run, conversation_id, language)
    return found


@app.post("/api/designs/{design_id}/remake")
def remake(design_id: str, jobs: BackgroundTasks, device: Device):
    """A new look for my own card. The points and voices never change."""
    with db.connect() as con:
        design = con.execute("SELECT * FROM card_designs WHERE id = ? AND card_type IN ('personal', 'private')", (design_id,)).fetchone()
        if not design:
            raise not_found()
        if design["card_type"] == "personal":
            recording_for(con, device, design["source_id"], own=True)
        elif not private.owns_design(con, device, design):
            raise not_found()
        speaker = con.execute("SELECT member_id FROM recordings WHERE id = ?", (design["source_id"],)).fetchone()["member_id"]
    spend(speaker, "extra")
    with db.connect() as con:
        if not con.execute("UPDATE card_designs SET status = 'designing' WHERE id = ? AND status != 'designing' AND remakes_left > 0",
                           (design_id,)).rowcount:
            raise HTTPException(409, "This card cannot get a new design right now.")
    jobs.add_task(cards.remake, design_id)
    return {"id": design_id}


# ---------- the comparison of a memory conversation ----------

@app.post("/api/conversations/{conversation_id}/compare")
def compare_now(conversation_id: str, jobs: BackgroundTasks, device: Device):
    """The host does not have to wait for someone who may never record."""
    with db.connect() as con:
        as_storyteller(con, device, conversation_id)
        me = as_host(con, device, conversation_id)["me"]
        if len(comparison.stories(con, conversation_id)) < 2:
            raise HTTPException(409, "A comparison needs at least two finished stories.")
    spend(me, "extra")
    with db.connect() as con:
        comparison.begin(con, conversation_id)
    jobs.add_task(comparison.run, conversation_id)
    return {"id": conversation_id}


@app.get("/api/conversations/{conversation_id}/shared")
def get_shared(conversation_id: str, device: Device):
    """One postcard with every moment of the conversation. All members can see it."""
    with db.connect() as con:
        as_storyteller(con, device, conversation_id, look=True)
        return shared.postcard(con, conversation_id)


@app.get("/api/conversations/{conversation_id}/missed/{member_id}")
def get_missed(conversation_id: str, member_id: str, device: Device):
    """What one person did not tell, and what others tell differently. Every member can see everyone's."""
    with db.connect() as con:
        as_storyteller(con, device, conversation_id, look=True)
        if not con.execute("SELECT 1 FROM members WHERE id = ? AND conversation_id = ?", (member_id, conversation_id)).fetchone():
            raise not_found()
        return comparison.missed(con, conversation_id, member_id)


@app.get("/api/conversations/{conversation_id}/board/{member_id}")
def get_board(conversation_id: str, member_id: str, device: Device):
    """The same as notes, with the proof of each one. Every member can see everyone's, without the marks its owner made."""
    with db.connect() as con:
        me = as_storyteller(con, device, conversation_id, look=True)["me"]
        if not con.execute("SELECT 1 FROM members WHERE id = ? AND conversation_id = ?", (member_id, conversation_id)).fetchone():
            raise not_found()
        return board.notes(con, conversation_id, member_id, me)


class NoteMark(BaseModel):
    key: Annotated[str, StringConstraints(max_length=40)]
    mark: Literal[board.MARKS] | None


@app.put("/api/conversations/{conversation_id}/board/marks")
def mark_note(conversation_id: str, body: NoteMark, device: Device):
    """Only on my own board."""
    with db.connect() as con:
        me = as_storyteller(con, device, conversation_id)["me"]
        if not board.mark(con, conversation_id, me, body.key, body.mark):
            raise not_found()
    return {"key": body.key, "mark": body.mark}


# ---------- shared photos ----------

class PhotoChange(BaseModel):
    caption: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]


def as_photo_member(con, device, conversation_id, look=False):
    """Like as_member, where people share photos. Everyone there sees them all, so on a board they are never part of a private card."""
    conversation = (as_viewer if look else as_member)(con, device, conversation_id)
    if conversation["type"] not in photos.ON:
        raise not_found()
    return conversation


def photo_member(conversation_id: str, device: Device):
    with db.connect() as con:
        return as_photo_member(con, device, conversation_id)["me"]


def photo_for(con, device, photo_id, own, removed=False):
    """A photo this device may see, or, with own, one that its person added."""
    row = con.execute("SELECT * FROM photos WHERE id = ?", (photo_id,)).fetchone()
    if not row or (row["removed_at"] is not None) != removed:
        raise not_found()
    conversation = as_photo_member(con, device, row["conversation_id"], look=not own)
    if own and conversation["me"] != row["added_by"]:
        raise not_found()
    return row


@app.post("/api/conversations/{conversation_id}/photos")
def add_photo(conversation_id: str, member_id: Annotated[str, Depends(photo_member)],
              photo: Annotated[UploadFile, File()], small: Annotated[UploadFile, File()]):
    """One photo per request, so that a bad one never stops the others."""
    spend(member_id, "photo")
    large, little = photos.read(photo), photos.read(small)
    if not large or not little:
        raise HTTPException(422, "This photo could not be read, or it is too large.")
    with db.connect() as con:
        return {"id": photos.add(con, conversation_id, member_id, large, little)}


@app.get("/api/photos/{photo_id}/file")
def see_photo(photo_id: str, device: Device, small: bool = False):
    with db.connect() as con:
        row = photo_for(con, device, photo_id, own=False)
    return FileResponse(photos.path(row, small), media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


@app.patch("/api/photos/{photo_id}")
def caption_photo(photo_id: str, body: PhotoChange, device: Device):
    with db.connect() as con:
        photo_for(con, device, photo_id, own=True)
        con.execute("UPDATE photos SET caption = ? WHERE id = ?", (body.caption, photo_id))
    return {"id": photo_id}


@app.delete("/api/photos/{photo_id}")
def remove_photo(photo_id: str, device: Device):
    """Gone for everyone at once. It can be put back for a minute, then its files are deleted."""
    with db.connect() as con:
        photo_for(con, device, photo_id, own=True)
        con.execute("UPDATE photos SET removed_at = ? WHERE id = ?", (time.time(), photo_id))
    photos.delete_later()
    return {"id": photo_id}


@app.post("/api/photos/{photo_id}/restore")
def restore_photo(photo_id: str, device: Device):
    with db.connect() as con:
        photo_for(con, device, photo_id, own=True, removed=True)
        con.execute("UPDATE photos SET removed_at = NULL WHERE id = ?", (photo_id,))
    return {"id": photo_id}


@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PATCH", "DELETE"])
def unknown(rest: str):
    raise not_found()


# ---------- the pages ----------

class Pages(StaticFiles):
    """The built web app. Any other path is a screen of the app, so it gets index.html."""
    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as error:
            if error.status_code != 404 or path.startswith("assets"):
                raise
            return await super().get_response("index.html", scope)


app.mount("/", Pages(directory=DIST, html=True, check_dir=False))
