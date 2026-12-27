import { useMemo } from 'react';
import type { AssistantState } from '../state/types';
import { DotAgent, type DotAgentState } from './DotAgent';

const STATES: Record<AssistantState, DotAgentState> = { idle: 'idle', listening: 'listening', processing: 'thinking', speaking: 'speaking' };
const INK = ['var(--dots-high)', 'var(--dots-low)'];

/** Saathi as a cloud of ink dots. The dots part around the pointer, a drag turns them and a press sends a ripple. It moves with the speaker's real voice, swirls while it thinks and opens up when it asks. */
export function SaathiDots({ state, getLevel }: { state: AssistantState; getLevel(): number }) {
  const level = useMemo(() => ({ get current() { return getLevel(); } }), [getLevel]);
  return <div className="saathi-dots"><DotAgent state={STATES[state]} level={level} size="100%" color={INK} dotSize={1.3} speed={0.8} /></div>;
}
