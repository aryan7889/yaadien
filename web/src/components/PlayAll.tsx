import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DayStory, Member } from '../api';
import { neighbour } from '../engine/days';
import { asParticipant } from '../pages/people';
import { playAlone } from './AudioPlayer';
import { Portrait } from './Portrait';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Plays the real recordings one after another and shows who is speaking. They stay separate files. One audio element plays them
 *  all, because phones only let a page go on with the element that was started by a tap.
 *  stories: the ones to play, in order. A story that is taken away stops at once. */
export function PlayAll({ stories, people, onPlaying }: { stories: DayStory[]; people: Member[]; onPlaying(id: string | null): void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [current, setCurrent] = useState<{ id: string; place: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [broken, setBroken] = useState(false);
  const [finished, setFinished] = useState(false);

  const resume = () => {
    setBroken(false);
    // Changing to another story also ends here; only a real problem is worth showing.
    audio.current!.play().catch((e: unknown) => { if (!(e instanceof DOMException && e.name === 'AbortError')) { setBroken(true); setPlaying(false); } });
  };
  const start = (story: DayStory | undefined, sounding = true) => {
    const sound = audio.current!;
    setTime(0);
    if (!story) {
      sound.pause();
      sound.removeAttribute('src');
      setCurrent(null);
      setPlaying(false);
      setFinished(true);
      return;
    }
    sound.src = story.audio_url!;
    setLength(story.duration_sec ?? 0);
    setCurrent({ id: story.id, place: stories.indexOf(story) });
    setFinished(false);
    if (sounding) resume();
    else setPlaying(false);
  };

  const now = current && stories.find((s) => s.id === current.id);
  const gone = current !== null && !now;
  // Its speaker deleted it or chose other people: nothing more of it is played. A paused one stays quiet.
  useEffect(() => { if (gone) start(neighbour(stories, current, 1), playing); }, [gone]);
  useEffect(() => { onPlaying(now && playing ? now.id : null); }, [now?.id, playing]);

  const first = now ?? stories[0];
  const speaker = first && people.find((m) => m.id === first.member_id);
  const player = (
    <audio ref={audio} preload="none" onPlay={() => { playAlone(audio.current!); setPlaying(true); }} onPause={() => setPlaying(false)}
      onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onDurationChange={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration); }}
      onEnded={() => { if (current) start(neighbour(stories, current, 1)); }} onError={() => { if (current) { setBroken(true); setPlaying(false); } }} />
  );
  if (!first || !speaker) return player;

  const { name } = speaker.person;
  const place = now ? stories.indexOf(now) : -1;
  return (
    <section className="play-all" aria-label="Play all" data-playing={playing}>
      {player}
      {!now ? (
        <>
          <div className="to-cards-faces" aria-hidden="true">
            {people.filter((m) => stories.some((s) => s.member_id === m.id)).slice(0, 5).map((m) => <span key={m.id}><Portrait person={asParticipant(m)} /></span>)}
          </div>
          <div className="play-all-text">
            <h3>{finished ? 'That was the last story' : stories.length === 1 ? 'One story' : `${stories.length} stories, one after another`}</h3>
            <p>In their own voices, in the order they were told.</p>
          </div>
          <button type="button" className="btn primary" onClick={() => start(stories[0])}><Play size={20} aria-hidden="true" /> {finished ? 'Play again' : stories.length === 1 ? 'Play' : 'Play all'}</button>
        </>
      ) : (
        <>
          <span className="play-all-face"><Portrait person={asParticipant(speaker)} /></span>
          <div className="play-all-text" aria-live="polite">
            <h3>{name}</h3>
            <p dir="auto">{now.title}</p>
            <p>{place + 1} of {stories.length}{now.heard_by === 'me' && ', only for you'}</p>
          </div>
          <div className="play-all-keys">
            <button type="button" aria-label="Story before" disabled={place < 1} onClick={() => start(stories[place - 1])}><SkipBack size={22} aria-hidden="true" /></button>
            <button type="button" className="play-all-main" aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? audio.current!.pause() : broken ? start(now) : resume())}>
              {playing ? <Pause size={28} aria-hidden="true" /> : <Play size={28} aria-hidden="true" />}
            </button>
            <button type="button" aria-label="Next story" disabled={place >= stories.length - 1} onClick={() => start(stories[place + 1])}><SkipForward size={22} aria-hidden="true" /></button>
          </div>
          <div className="play-all-time">
            <span>{clock(time)}</span>
            <input type="range" min={0} max={length || 1} step={0.1} value={Math.min(time, length || 1)} aria-label={`Place in ${name}’s story`} aria-valuetext={`${clock(time)} of ${clock(length)}`}
              onChange={(e) => { audio.current!.currentTime = Number(e.target.value); setTime(Number(e.target.value)); }} />
            <span>{clock(length)}</span>
          </div>
          {broken && <p className="form-problem" role="alert">This story could not be played. Check your internet, then tap play again, or go to the next one.</p>}
        </>
      )}
    </section>
  );
}
