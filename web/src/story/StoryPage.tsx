import { ArrowDown, Mic, MicOff, Pause } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AudioWaveform } from '../components/AudioWaveform';
import { safeWords, wordsOf } from '../engine/pen.ts';
import type { AssistantState, ConversationState } from '../state/types';
import { PenWords } from './PenWords';
import { SaathiDots } from './SaathiDots';
import './story.css';

interface Props {
  state: Pick<ConversationState, 'status' | 'muted' | 'segments' | 'live'>;
  mood: AssistantState;
  getLevel(): number;
  /** What the story is about. It stays at the top of the page while the person speaks. */
  topic: string;
  problem: string | null;
  /** False when live words do not work. The pen then promises nothing. */
  wordsWork: boolean;
  /** Saathi's question, in text. */
  question: string | null;
  welcome: ReactNode;
  /** Shown under the words once the recording has ended. */
  review: ReactNode;
}

const SETTLED_MS = 700;

/** The recording screen: a sheet of paper. A pen writes what the person says, and Saathi is a small cloud of ink in the corner. */
export function StoryPage({ state, mood, getLevel, topic, problem, wordsWork, question, welcome, review }: Props) {
  const { status, muted, segments, live } = state;
  const scroller = useRef<HTMLDivElement>(null), pinned = useRef(true);
  const [away, setAway] = useState(false);

  const heard = live ? `${live.id} ${live.stable} ${live.tentative}` : '';
  const [settled, setSettled] = useState('');
  useEffect(() => { const timer = setTimeout(() => setSettled(heard), SETTLED_MS); return () => clearTimeout(timer); }, [heard]);
  const written = useRef({ id: '', count: 0 });
  const lines = useMemo(() => {
    const all = segments.map(({ id, text }) => ({ id, text }));
    if (!live) return all;
    const count = safeWords(live, written.current.id === live.id ? written.current.count : 0, settled === heard);
    written.current = { id: live.id, count };
    return count ? [...all, { id: live.id, text: wordsOf(`${live.stable} ${live.tentative}`).slice(0, count).join(' ') }] : all;
  }, [segments, live, heard, settled]);

  const toEnd = (behavior: ScrollBehavior = 'auto') => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior });
  useLayoutEffect(() => { if (pinned.current) toEnd(); }, [lines, status, question]);
  const onScroll = () => {
    const el = scroller.current!;
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    setAway(!pinned.current);
  };

  const hearing = status === 'live' && !muted, Icon = muted ? MicOff : status === 'paused' ? Pause : Mic;
  const label = status === 'ready' ? 'Microphone ready' : status === 'paused' ? 'Recording paused' : status === 'ended' ? 'Recording ended' : muted ? 'Microphone muted' : 'Listening';
  const hint = muted ? 'Unmute when you want to go on.' : wordsWork ? 'Start speaking. The pen writes what you say.' : 'Start speaking. Your voice is being recorded.';

  return (
    <div className="story-stage" data-status={status}>
      <section className="sheet" aria-label="Your story">
        <SaathiDots state={mood} getLevel={getLevel} />
        <div className="listening" data-on={hearing}>
          <span className="mic-badge"><Icon size={16} aria-hidden="true" /></span>
          <span role="status">{label}</span>
          <AudioWaveform getLevel={getLevel} active={hearing} bars={30} />
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        {status === 'ready' ? welcome : (
          <>
            <h2 className="sheet-topic" dir="auto">{topic}</h2>
            {(lines.length > 0 || status === 'live') && (
              <div className="sheet-scroll" ref={scroller} onScroll={onScroll} tabIndex={0} role="log" aria-label="Your words">
                <PenWords lines={lines} writing={status === 'live' || status === 'paused'} getLevel={getLevel} />
                {status === 'live' && !lines.length && <p className="pen-hint">{hint}</p>}
              </div>
            )}
            {away && status === 'live' && <button type="button" className="jump" onClick={() => { pinned.current = true; setAway(false); toEnd('smooth'); }}><ArrowDown size={15} aria-hidden="true" /> Back to the pen</button>}
            {review}
          </>
        )}
        <div role="status">{question && <p className="saathi-asks"><span>Saathi asks</span><strong dir="auto">{question}</strong></p>}</div>
      </section>
    </div>
  );
}
