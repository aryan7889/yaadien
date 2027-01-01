# Do Yaadein, the pages

React, TypeScript, Vite and three.js. The pages talk to the server in `../server`; run that first.

    npm run dev        # http://localhost:5199
    npm test           # state and engine tests
    npm run build      # typecheck and production build

Screens are listed in `src/main.tsx`:

- `/`: the landing page, always. `/conversations` lists your conversations.
- `/story`: the scroll story, `src/tale/` (not `src/story/`, which is the recording screen). `timeline.ts` says when everything happens and
  where the camera is, `draw.ts` draws the city and its people on a canvas, `TalePage.tsx` holds the words. Its family is made up.
- `/boards`: the same screen with boards.
- `/new` and `/new/board`: type, title and people.
- `/starters`: only for the owner. Who can start conversations, and invitations for more people. `/start#<code>` is such an invitation.
- `/join#<token>`: a private link. What follows the # is never sent to a server (`engine/links.ts`). It asks for the password (`LoginForm.tsx`), or for a new one the first time, and goes to the room. A device that is
  logged out sees the same form at the room's own address, with a choice of who is there when people share the device.
- `/card/<id>`: one private card (`CardPage.tsx`), drawn by `scrapbook/Private.tsx`. `CardInbox.tsx` lists the cards on the board and the list screen.
  On a work board it is the same book without a picture. `WorkRoom.tsx` what everyone but the manager sees, and `components/SendAll.tsx` the manager's check.
- `/c/<id>`: the conversation room. `src/pages/StoryRoom.tsx` is the screen, `src/story/` draws its sheet of paper with the pen, `src/scene/` the view behind it, `src/engine/drafts.ts` keeps what is not saved yet, `src/engine/saathi.ts` decides when Saathi asks, `src/engine/storyRecorder.ts` records,
  and `src/engine/liveWords.ts` shows the words while you speak. `src/components/MemoryWall.tsx` shows everyone's photos on a
  turning block on phones and a wide stage on laptops (`PhotoRing.tsx`).
  In Our Day it asks who can hear the story before saving it (`components/WhoCanHear.tsx`), and `Days` in `DayStories.tsx` lists the days.
  On a board the same screen records a private note, and `BoardNotes.tsx` with `components/LineSorter.tsx` lets its speaker
  choose who gets each line.
- `/c/<id>/day/<date>`: Our Day, the card of one day (`DayCard` in `DayStories.tsx`) with `components/PlayAll.tsx`.
- `/c/<id>/postcards`: everyone's postcards, the shared one and the album (`components/Postcards.tsx`). `/c/<id>/missed`: what you missed, and
  `/c/<id>/missed/<member>`: what someone else missed (`components/Missed.tsx`). Both use `components/useCards.tsx`.
- `/conversation`: the studio with its demo script. Nothing links to it.

The new screens are in `src/pages`, and `src/api.ts` is the only file that talks to the server.

`src/scrapbook` draws every postcard as a book with pages. `Album.tsx` is the photo album; `albumPages.ts` decides in plain code
which photos and words share a page (tests in `tests/album.test.ts`).

`src/board` is the "What I Missed" corkboard: `MissedBoard.tsx` hangs the notes, `Note.tsx` is one paper, `Detail.tsx` the
opened note, `words.ts` every fixed word, and `layout.ts` decides in plain code where each note goes (tests in `tests/board.test.ts`).

## Design system: Midnight Ember

- `src/styles/tokens.css` is the only place with colour values. Both screens, the portraits and the host's
  3D lights read from it (`src/styles/token.ts` hands tokens to three.js).
- `src/styles/controls.css` holds the shared buttons, fields and choices. `Brand` and `StartLink` in
  `src/components` are the one logo and the one Start Conversation button.
- The crowd on the landing page keeps its own colours on purpose. No token touches it.

## Pixel interface (experiment)

An optional recording screen in `src/pixel`, off by default. Turn it on from the Microphone / Demo speech menu
(Interface), or open `/conversation?ui=pixel`; `?ui=classic` goes back. The choice is remembered.

- It shows the same state and calls the same actions as the classic screen; `App.tsx` hands both the same props.
- `phases.ts` works out the six phases from real state. Understanding and Postcards say "Not connected yet" until
  something passes `derivePhases` a report for them.
- `src/audio/tape.ts` records the microphone stream the speech engine has already opened, only for conversations
  started in this interface. Audio stays in the tab's memory. `player.ts` plays it back against the transcript's times.

## Landing page

- `src/landing/crowd/choreography.ts` holds the crowd's movement, measured from the reference clip: where
  every head and hand is at the start, at 1.45 s and at the end, and how the push-in is timed.
- The people are described in `scripts/crowd/cast.ts` and sculpted by `scripts/crowd/person.ts`.
  After changing either, run `npm run crowd` to rebuild `src/landing/crowd/crowd.bin` (about 20 s).
- In development, `crowdAt(seconds)` in the browser console freezes the crowd at one moment.

## The film

`film/` makes the video that explains the project: `timing.ts` is the clock (scenes in bars of music), `scenes.ts`, `opening.ts` (the problem) and `finale.ts` (the last part) what is seen, `kit.ts` the
parts, `music.mjs` the sound, made from numbers. People and words in it are made up, and there is no speaking voice on purpose.

- Watch it while working, without sound: `npx vite --port 5199`, then `/film/index.html?t=60` starts at one minute.
- `node film/render.mjs <folder> 12.5,40` draws single pictures in seconds. `node film/render.mjs` makes the whole film in `output/film/`,
  which is never committed. It took 51 minutes at 60 pictures a second.
- `node film/render.mjs ../output/film 38-48.4,69.2-79.6` draws only those seconds again inside the finished film and keeps its sound. When the film
  became longer or shorter, give everything from the first changed second to the end; then it gets new music too.
  A scene added at the very start goes in front of the finished film: `node film/render.mjs ../output/film 0+14.4`.
  `film/thumbnail.html` draws the video's thumbnail in the same style.
- The app's screens in it are the real ones: `app.tsx` and `stages.tsx` mount them with a made-up family on a clock that can be stopped, and press
  their buttons at the times in `DEEDS`. `plates.ts` lists the screens. `node film/plates.mjs` photographs every frame into `film/plates/` (never
  committed), or only some screens: `node film/plates.mjs missed,sort`. Do this first, and again after those pages or `DEEDS` change. It also
  writes down where the buttons are (`spots.json`), so that the cursor and the labels find them.

## The reel

`film/reel/` makes the 30-second upright reel for Instagram and Shorts, under the name Yaadien. It is a small 3D world in three.js: `clay.ts` the material and the people,
`home.ts`, `city.ts`, `flight.ts` and `stage.ts` the four places, `shots.ts` the cameras and every word on the screen, `engine.ts` the camera (each picture is the average
of many, which gives soft shadows, focus and movement blur), `music.mjs` the sound, made from numbers. `render.mjs` makes it without a speaking voice.

- With `npx vite --port 5199` running: `/film/reel/reel.html?t=12` plays roughly from second 12. `node film/reel/render.mjs <folder> 1.5,12` draws single pictures.
- From nothing: `node film/reel/photos.mjs` (the family's photos, taken in the village), `node film/reel/screens.mjs` (the app's real pages on a phone, with a made-up
  family), then `node film/reel/render.mjs` into `output/reel/`. `node film/reel/render.mjs ../output/reel 4-9` draws only those seconds again.
- The app's pages in it are the real ones (`screens.tsx`). Only the name beside the logo is changed to Yaadien, because the app still says Do Yaadein.
- `engine/.venv/Scripts/python web/film/reel/voice.py` adds a speaking voice from Sarvam (real credits). It is an AI voice, for this advert only, because the owner
  asked for it; the app never uses one. The words and their seconds are in `LINES`, and a line that is already made is not paid for again.
- Smaller copies of the finished reel, with a female and a male voice, are in `docs/reel/`. Everyone in them is made up, so they may be public.

## The studio

Two sources, switched from the button at the top right:

- **Microphone** (default where supported): real transcription through the browser's Web Speech API.
  Chrome and Edge work best and usually send audio to their own speech service. It cannot tell
  voices apart, so select the person who is talking.
- **Demo script**: a written conversation. The microphone is never opened.

There are no AI replies or summaries yet.

## Extending it

- `src/engine/types.ts` is the seam. `src/engine/speechEngine.ts` does the microphone. For another
  speech service, speaker identification or AI, implement `ConversationEngine` and create it in `src/App.tsx`.
- Engines emit events (`partial`, `final`, `speaker`, `assistant`, `presence`, `problem`). `src/state/reducer.ts`
  turns them into interface state. Components never import an engine.
- To attach a photo to a moment, dispatch `media/link` with the media id and segment id.
- `src/components/PostcardOutline.tsx` marks where the generated summary goes.
- To replace the avatar, return the `AvatarScene` interface from `src/avatar/createAvatarScene.ts`.
- Sample people, lines and pictures live in `src/data/`.
