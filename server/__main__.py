"""python -m server            open to phones on the same Wi-Fi (no microphone there: phones need https for that)
python -m server --tunnel   an https address through Cloudflare, so phones can record. Anyone with a link can reach it.
python -m server --local    only this computer
python -m server --server   on a public server that gives it an https address, such as Railway. See docs/server.md
python -m server --new-password "Name"   someone who starts conversations forgot their own password: they choose a new one. It only
                                         works here, on the computer that runs the app. Everyone else asks their host.
python -m server --owner "Name"          this person can invite others to start conversations. It only works here too."""
import os
import re
import shutil
import subprocess
import sys
import threading

import uvicorn

from server import db, hosting, starters
from server.app import DIST, lan_address
from config import api_key  # in engine/, see server/__init__.py

PORT = 8000


def for_host(who, change, done):
    """Finds one person who has their own profile, by name or ID, and does change(con, id) for them. Returns what to tell."""
    db.prepare()
    with db.connect() as con:
        hosts = con.execute("""SELECT p.id, p.name, (SELECT title FROM conversations WHERE host_id = p.id ORDER BY created_at DESC LIMIT 1) AS title
                               FROM people p WHERE p.id = p.created_by AND ? IN (p.id, p.name)""", (who,)).fetchall()
        if not hosts:
            return "No one with this name starts conversations here."
        if len(hosts) > 1:
            return "There is more than one. Use the ID instead of the name:\n" + "\n".join(f"{h['id']}  {h['name']}, {h['title'] or 'no conversations'}" for h in hosts)
        change(con, hosts[0]["id"])
    return f"{hosts[0]['name']}: {done}"


def new_password(who):
    """Forgets a host's password. They choose the next one on a device they used before."""
    def forget(con, person_id):
        for table in ("logins", "logins_open", "login_resets"):
            con.execute(f"DELETE FROM {table} WHERE person_id = ?", (person_id,))
    return for_host(who, forget, "choose a new password now, on a phone or computer where you were logged in before.")


def make_owner(who):
    return for_host(who, lambda con, person_id: starters.add(con, person_id, "owner"), "you can invite people to start conversations now.")


def tunnel_address(line):
    """The address in a line that cloudflared prints, or None. It can have more than one part, like name.z1.trycloudflare.com."""
    found = re.search(r"https://(?!api\.)[a-z0-9.-]+\.trycloudflare\.com", line)
    return found and found[0]


def open_tunnel():
    """Starts cloudflared and uses the address it is given for every join link made from now on."""
    program = shutil.which("cloudflared") or r"C:\Program Files (x86)\cloudflared\cloudflared.exe"
    try:
        tunnel = subprocess.Popen([program, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{PORT}"],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    except FileNotFoundError:
        sys.exit("cloudflared is not installed. Run: winget install Cloudflare.cloudflared")

    def watch():
        for line in tunnel.stderr:
            address = tunnel_address(line)
            if address and "PUBLIC_URL" not in os.environ:
                os.environ["PUBLIC_URL"] = address
                print(f"Phones, from anywhere: {address}\n"
                      "This address is new each time, so make new join links after a restart.", flush=True)
        print("The tunnel has closed.", flush=True)

    threading.Thread(target=watch, daemon=True).start()
    return tunnel


if __name__ == "__main__":
    for option, do in (("--new-password", new_password), ("--owner", make_owner)):
        if option in sys.argv:
            name = sys.argv[sys.argv.index(option) + 1:]
            sys.exit(print(do(name[0])) if name else f'Add the name, like this: {option} "Aarav"')
    if not (DIST / "index.html").exists():
        sys.exit("The pages are not built yet. Run: cd web && npm run build")
    db.prepare()
    with db.connect() as con:
        if starters.without_owner(con):
            print('Nobody can invite people to start conversations yet. To be the owner, run: python -m server --owner "Your name"', flush=True)
    if "--server" in sys.argv:
        problem = hosting.problem()
        if problem:
            sys.exit(problem)
        print(f"The app is at {hosting.public_address() or 'an address that is not set yet'}", flush=True)
        if not api_key():
            print("SARVAM_API_KEY is not set: recordings are kept, but nothing is written down or compared.", flush=True)
        # Only the server's own front door reaches this port, so its word is taken for https. An update waits for uploads to finish.
        uvicorn.run("server.app:app", host="0.0.0.0", port=int(os.environ.get("PORT", PORT)), access_log=False, log_level="warning",
                    proxy_headers=True, forwarded_allow_ips="*", timeout_graceful_shutdown=25)
        sys.exit()
    wifi = not {"--local", "--tunnel"} & set(sys.argv)
    print(f"This computer: http://localhost:{PORT}", flush=True)
    if wifi:
        print(f"Phones on the same Wi-Fi: http://{lan_address()}:{PORT}", flush=True)
    if "--local" in sys.argv:
        os.environ.setdefault("PUBLIC_URL", f"http://localhost:{PORT}")  # nothing else can reach it, so links say so
    if "--tunnel" in sys.argv:
        os.environ["YAADEIN_TUNNEL"] = "1"  # no links before its address is known
    tunnel = open_tunnel() if "--tunnel" in sys.argv else None
    try:
        # No access log: join links are secret and would be written into it.
        uvicorn.run("server.app:app", host="0.0.0.0" if wifi else "127.0.0.1", port=PORT, access_log=False, log_level="warning")
    finally:
        if tunnel:
            tunnel.terminate()
