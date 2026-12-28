import { FileAudio, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, messageOf, type Conversation, type Member, type Place } from '../api';
import { AudioPlayer } from '../components/AudioPlayer';
import { ConversationControls } from '../components/ConversationControls';
import { Modal } from '../components/Modal';
import { ExampleLink } from '../components/StartLink';
import { isClear, NOBODY_YET, WhoCanHear } from '../components/WhoCanHear';
import { STORY_LANGUAGES } from '../data/languages';
import { drafts } from '../engine/drafts';
import { createStoryRecorder } from '../engine/storyRecorder';
import { useConversation } from '../hooks/useConversation';
import { useSaathi } from '../hooks/useSaathi';
import { useRecordingClock } from '../hooks/useRecordingClock';
import { Link, navigate, postcardsPath, setLeaveGuard } from '../router';
import type { ConversationState } from '../state/types';
import { Backdrop } from '../scene/Backdrop';
import { StoryPage } from '../story/StoryPage';
import { CardInbox } from './CardInbox';
import { asParticipant, isBoard, NOTICE } from './people';

const BLOCKED = 'The microphone is blocked. Tap the icon next to the page address, allow the microphone, then try again. You can also upload an audio file.';
const PROBLEMS: Record<string, string> = {
  NotAllowedError: BLOCKED,
  SecurityError: 'This address cannot use the microphone. Open the https link instead, or upload an audio file.',
  NotFoundError: 'No microphone was found. Connect one and try again, or upload an audio file.',
  NotReadableError: 'Another app is using the microphone. Close it and try again, or upload an audio file.',
};
const NO_WORDS = 'Live words are not available right now. Your recording is not affected, so keep talking.';
const CUT_OFF = 'Your phone stopped the microphone. Everything you said until then is kept below.';
const TIME_UP = 'You reached the longest time for one recording. Everything you said until then is kept below.';
const FOUND = 'This recording was not saved last time. It was kept on this device, so you can still save it.';
const TEXT = {
  start: 'Start recording', again: 'Record again', endTitle: 'Finish your story?',
  endBody: 'Next you can listen to it, save it or record it again.', stay: 'Keep talking', end: 'Finish',
};

const NOTE_TEXT = { ...TEXT, endTitle: 'Finish your note?', endBody: 'Next you can listen to it, then let the app sort your lines.' };

const DAY_TEXT = { ...TEXT, endBody: 'Next you can listen to it, then choose who can hear it.' };

function savedLanguage() {
  const wanted = localStorage.getItem('story.language');
  return STORY_LANGUAGES.find(([tag]) => tag === wanted)?.[0] ?? 'auto';
}

interface Props { room: Conversation; me: Member; onChanged(): Promise<unknown>; children: ReactNode }

/** Records one person's story, or a note on a board. Nobody else's words appear here: hearing them first would change what they
 *  remember, and on a board and in Our Day they can be private. */
export function StoryRoom({ room, me, onChanged, children }: Props) {
  const board = isBoard(room.type), day = room.type === 'day';
  const place: Place = board ? 'boards' : day ? 'days' : 'conversations';
  const it = board ? 'note' : 'story';
  const [language, setLanguage] = useState<string>(savedLanguage);
  const [wordsWork, setWordsWork] = useState(true);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ blob: Blob; url: string; uploaded: boolean } | null>(null);
  const [discarding, setDiscarding] = useState<'saved' | 'draft' | null>(null);
  const [leavingTo, setLeavingTo] = useState<string | null>(null);
  const [hears, setHears] = useState(NOBODY_YET); // Our Day only
  const begun = useRef(false);
  const cutOff = useRef(() => {});

  const [recorder] = useState(() => createStoryRecorder({
    conversationId: room.id, place, speakerId: me.id, language, onLiveWords: setWordsWork, onCutOff: () => cutOff.current(),
    onPiece: (piece) => void drafts.add(me.id, piece),
  }));
  const initial = useMemo<ConversationState>(() => ({
    title: '', status: 'ready', muted: false, assistant: 'idle', activeSpeakerId: null, live: null, segments: [],
    media: [], problem: null, participants: [asParticipant(me)],
    // Only the first value counts; the room refreshes every few seconds.
  }), []);
  const { state, actions } = useConversation(recorder, initial);
  const saathi = useSaathi(room.id, state, recorder.getLevel, room.type === 'memory' && wordsWork);
  const getElapsed = useRecordingClock(state.status);

  const unsaved = state.status !== 'ready' || draft !== null;
  useEffect(() => {
    if (!unsaved) return;
    setLeaveGuard((to) => { setLeavingTo(to); return false; });
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => { setLeaveGuard(null); removeEventListener('beforeunload', warn); };
  }, [unsaved]);
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url); }, [draft]);

  useEffect(() => {
    void drafts.load(me.id).then((blob) => {
      if (!blob || begun.current) return;
      setProblem(FOUND);
      setDraft({ blob, url: URL.createObjectURL(blob), uploaded: false });
    });
  }, [me.id]);

  const start = async () => {
    begun.current = true;
    setBusy(true);
    setProblem('');
    setWordsWork(true);
    try {
      await recorder.open();
      void drafts.clear(me.id);
      actions.start();
    } catch (error) {
      setProblem(PROBLEMS[error instanceof Error ? error.name : ''] ?? 'The microphone could not be opened. Try again, or upload an audio file.');
    }
    setBusy(false);
  };
  const end = async (note = '') => {
    actions.end();
    setProblem(note);
    const blob = await recorder.recording();
    setDraft({ blob, url: URL.createObjectURL(blob), uploaded: false });
  };
  cutOff.current = () => void end(CUT_OFF);
  const longest = room.limits?.seconds, timeUp = useRef(() => {});
  timeUp.current = () => void end(TIME_UP);
  useEffect(() => {
    if (!longest || state.status !== 'live') return;
    const timer = setInterval(() => { if (getElapsed() >= longest * 1000) { clearInterval(timer); timeUp.current(); } }, 250);
    return () => clearInterval(timer);
  }, [longest, state.status, getElapsed]);
  const reset = () => { void drafts.clear(me.id); setDraft(null); setHears(NOBODY_YET); setProblem(''); actions.reset(); };
  const upload = (file: File | undefined) => {
    if (!file) return;
    setProblem('');
    setDraft({ blob: file, url: URL.createObjectURL(file), uploaded: true });
  };
  const save = async () => {
    setBusy(true);
    setProblem('');
    try {
      await api.saveRecording(room.id, place, language, draft!.blob, day ? hears : undefined);
      await onChanged();
      reset();
    } catch (error) {
      setProblem(`Your ${it} is not saved yet. ${messageOf(error)} It is still on this device and stays here until you save it or drop it.`);
    }
    setBusy(false);
  };
  const change = async (work: Promise<unknown>) => {
    setBusy(true);
    try { await work; await onChanged(); setProblem(''); } catch (error) { setProblem(messageOf(error)); }
    setBusy(false);
  };

  const recording = me.recording;
  const live = state.status === 'live' || state.status === 'paused';
  const review = draft && (
    <section className="story-card" aria-label="Your recording">
      <h3>Listen to your {it}</h3>
      <AudioPlayer src={draft.url} label="Your recording" />
      {day && <WhoCanHear people={room.members.filter((m) => m.id !== me.id)} value={hears} onChange={setHears} />}
      <div className="story-actions">
        <button type="button" className="btn primary" disabled={busy || (day && !isClear(hears))} onClick={() => void save()}>{busy ? 'Saving' : problem && ![CUT_OFF, FOUND, TIME_UP].includes(problem) ? 'Try again' : board ? 'Sort my note' : 'Save my story'}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => (draft.uploaded ? reset() : setDiscarding('draft'))}>{draft.uploaded ? 'Choose another' : 'Record again'}</button>
      </div>
      <p>{recording ? 'Saving replaces the story you saved before.' : day ? (isClear(hears) ? 'You can change this later.' : 'Choose at least one person, or everyone.') : NOTICE(room.type)}</p>
    </section>
  );
  const { limits } = room;
  const share = limits && (limits.problem
    ? <><p className="story-hint">{limits.problem}</p><p><ExampleLink className="btn small" /></p></>
    : <p className="story-hint">This is a public test. A recording can be {limits.seconds / 60} minutes long, and you have {limits.left} of {limits.each} left today.</p>);
  const picker = !limits?.problem && (
    <label className="btn small story-file"><FileAudio size={16} aria-hidden="true" /> Upload an audio file
      <input type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.opus,.amr,.webm" className="sr-only" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
  const welcome = (
    <div className="welcome">
          {board && <CardInbox boardId={room.id} onlyNew />}
      {!review && <h2>{room.question || room.title}</h2>}
      {!review && share}
      {!review && room.public && <p className="story-hint">This conversation is the public example: everyone who visits the app can see and hear it.</p>}
      {review || (recording ? (
        <section className="story-card" aria-label="Your saved story">
          <h3>{{ processing: 'Finding the points in your story', ready: 'Your postcard is ready', saved: 'Your story is saved', failed: 'Your story is not ready' }[recording.status]}</h3>
          {recording.playable && <AudioPlayer key={recording.id} src={api.recordingUrl(recording.id)} label="Your saved story" />}
          {recording.status === 'processing' && <p>This takes a minute or two. You can close this page; it continues by itself.</p>}
          {recording.status === 'ready' && board && <p>Your own voice is on every point.</p>}
          {recording.status === 'saved' && <p>It was saved before the app could find its points. The recording goes to Sarvam for that.</p>}
          {recording.status === 'failed' && <p>{recording.error}{recording.can_retry && ' Try once more, or record again.'}</p>}
          <div className="story-actions">
            {recording.status === 'ready' && !board && <Link className="btn small primary" href={postcardsPath(room.id)}>Open my postcard</Link>}
            {recording.can_retry && <button type="button" className="btn small primary" disabled={busy} onClick={() => void change(api.retryRecording(recording.id))}>{recording.status === 'saved' ? 'Find my points' : 'Retry'}</button>}
            <button type="button" className="btn small" disabled={busy} onClick={() => setDiscarding('saved')}><Trash2 size={16} aria-hidden="true" /> Delete</button>
            {picker}
          </div>
        </section>
      ) : (
        <>
          <p>You are here as {me.person.name}. {NOTICE(room.type)}</p>
          {board && <p className="story-hint">Speak about everyone in one go, in any order. Say each person’s name before their part.</p>}
          <div className="story-setup">
            <label className="field">I will speak in
              <select value={language} onChange={(e) => { setLanguage(e.target.value); localStorage.setItem('story.language', e.target.value); recorder.setLanguage!(e.target.value); }}>
                {STORY_LANGUAGES.map(([tag, label]) => <option key={tag} value={tag}>{label}</option>)}
              </select>
            </label>
            {picker}
          </div>
          <p className="story-privacy">Your recording goes to Sarvam, {board ? 'to show your words and to sort your lines.' : day ? 'to show your words, to find the points in your story, and to suggest a question your listeners can ask you.' : 'to show your words, to find the points in your story, and so Saathi can ask a question when you pause.'}</p>
        </>
      ))}
    </div>
  );

  return (
    <>
      <Backdrop getLevel={recorder.getLevel} photos={day || room.type === 'work' ? null : room.photos} />
      <StoryPage state={state} mood={saathi.mood} getLevel={recorder.getLevel} topic={room.question || room.title} wordsWork={wordsWork}
        problem={problem || (live && !wordsWork ? NO_WORDS : null)} question={saathi.question} welcome={welcome} review={review} />
      <div className="deck" data-solo={!room.is_host}>
        {!draft && (
          <ConversationControls
            text={board ? NOTE_TEXT : day ? DAY_TEXT : recording ? { ...TEXT, start: 'Record again' } : TEXT} busy={busy || !!(limits?.problem && !live)} status={state.status} muted={state.muted} getElapsed={getElapsed}
            onStart={() => void start()} onPause={actions.pause} onResume={actions.resume} onToggleMute={actions.toggleMute} onEnd={() => void end()}
            onReset={reset}
          />
        )}
        {children}
      </div>
      {discarding === 'draft' && (
        <Modal label="Record again?" className="narrow" onClose={() => setDiscarding(null)}>
          <h2>Record again?</h2>
          <p>The recording you just made is not saved, and will be dropped.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setDiscarding(null)}>Keep it</button>
            <button type="button" className="btn danger" onClick={() => { setDiscarding(null); reset(); }}>Record again</button>
          </div>
        </Modal>
      )}
      {discarding === 'saved' && recording && (
        <Modal label="Delete your story?" className="narrow" onClose={() => setDiscarding(null)}>
          <h2>Delete your story?</h2>
          <p>Your recording is deleted for everyone. This cannot be undone.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setDiscarding(null)}>Keep it</button>
            <button type="button" className="btn danger" onClick={() => { setDiscarding(null); void change(api.deleteRecording(recording.id)); }}>Delete</button>
          </div>
        </Modal>
      )}
      {leavingTo && (
        <Modal label="Leave without saving?" className="narrow" onClose={() => setLeavingTo(null)}>
          <h2>Leave without saving?</h2>
          <p>Your {it} is not saved yet. If you leave now, this recording is lost.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setLeavingTo(null)}>Stay here</button>
            <button type="button" className="btn danger" onClick={() => { setLeaveGuard(null); void drafts.clear(me.id); navigate(leavingTo); }}>Leave</button>
          </div>
        </Modal>
      )}
    </>
  );
}
