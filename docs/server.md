# The app on a public server

`python -m server --server` runs the app on a server that gives it an https address. The `Dockerfile` in the project folder builds
everything it needs: Python, Node, FFmpeg and the pages. It runs on Railway, in Singapore, as a test since
28 December 2026: **with made-up stories only**, on the free trial (0.5 GB of storage). The real data is still only on the family's own computer.

## What must be set there

| Setting | Value | Why |
|---|---|---|
| Volume | mounted at `/data`, only one | Recordings, photos and the database live here. Without it the app refuses to start on Railway, because an update would delete everything. |
| `START_CODE` | a long secret, at least 20 characters | While the app is empty, only whoever opens `/start#<this code>` becomes the owner. Without it the app refuses to start. It is worth nothing once there is an owner. |
| `SARVAM_API_KEY` | your key | Enter it yourself on Railway's own page. Without it recordings are kept, but nothing is written down. |
| `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | `30` | An update lets uploads finish. Railway's own value is 0, which cuts them off. |
| `ANYONE_CAN_START` | `yes`, only for a public test | Nobody needs an invitation. Whoever starts like that is a visitor with limits. |
| `DAILY_RECORDINGS` | a number, 40 without it | How many recordings all visitors can make together in one day. `0` stops them. |
| Health check | `/api/health` | Railway sees that the app is up and can read its data. |
| Region | Southeast Asia (Singapore) | The nearest one to India. |

Set these on Railway's settings page. Its settings file (`railway.json`) stops working for new apps, so there is none here.
`PORT` and the public address come from Railway. Set `PUBLIC_URL` only for a web name of your own.

## Putting a new version online

The app there stays on one fixed commit, so a push to GitHub changes nothing online. To update it, connect the service to the
repository again with the new commit (`commitSha`), after all tests pass.

## A public test

- A visitor can make 3 recordings a day of up to 2 minutes each. Live words, questions, new designs, translations and photos have limits
  too (`server/limits.py`). The owner, invited people and everyone in their conversations have none.
- Anyone can come back as a new visitor, so only the total of `DAILY_RECORDINGS` really protects the credits. A day starts at midnight UTC,
  5:30 in the morning in India.
- The owner can choose one finished memory conversation as the example, on the page "Who can start". Then the front page has a button
  "Try an example", and `/example` opens it for everyone without a login. Ask everyone in it first: anyone can hear them.

## Good to know

- An update takes the app offline for a few seconds, or up to half a minute while a story is being processed. A recording that is not saved yet stays on the person's own device, and work
  that was interrupted goes on by itself.
- A file over 97 MB is refused before it fills the disk.
- Railway keeps a list of the addresses people open. The secret part of a link is behind a #, which browsers never send, so it is not in
  that list. The program itself keeps no such list.
- `python -m server --owner "Name"` and `--new-password "Name"` work on the server too, in its own terminal.
- `.dockerignore` names the only files that may get into the built app, so recordings and the key never do.
- To try the container on this computer, with Docker running and made-up data only: `docker build -t yaadein-test .`, then
  `docker run --rm -e YAADEIN_DATA=/tmp/d yaadein-test python -m unittest server.test_app`, and the same for the other suites.
- After changing a Python package, write `server/requirements.lock` again: `engine/.venv/Scripts/python -m pip freeze`.
