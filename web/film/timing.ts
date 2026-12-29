/** The film's clock. Everything sits on the music: 100 beats a minute, so one bar is 2.4 seconds. The pictures and the music both read this. */
export const BAR = 2.4, BEAT = 0.6, FPS = 60, W = 1920, H = 1080;
/** [scene, bars]. */
export const PLAN = [
  ['dark', 2], ['quotes', 4], ['sky', 2], ['logo', 2], ['ways', 3], ['alone', 3], ['paper', 4], ['proof', 4], ['missed', 5], ['book', 4],
  ['photos', 3], ['languages', 3], ['board', 5], ['work', 3], ['day', 6], ['small', 4], ['nevers', 6], ['end', 5],
] as const;
export type SceneId = (typeof PLAN)[number][0];
let bar = 0;
export const SCENES = PLAN.map(([id, bars]) => { const from = bar * BAR; bar += bars; return { id, from, to: bar * BAR }; });
export const LENGTH = bar * BAR;
export const startOf = (id: SceneId) => SCENES.find((s) => s.id === id)!.from;

/** Sounds that belong to something seen: [seconds into the scene, sound]. */
export type Sound = 'pop' | 'whoosh' | 'tick' | 'chime' | 'page' | 'off' | 'low' | 'stamp';
const CUES: Partial<Record<SceneId, [number, Sound][]>> = {
  dark: [[2.4, 'off']],
  sky: [[1.2, 'chime']],
  logo: [[0, 'chime'], [0.1, 'low']],
  ways: [[0.5, 'pop'], [0.8, 'pop'], [1.1, 'pop']],
  alone: [[0.6, 'pop'], [0.8, 'pop'], [1, 'pop'], [1.2, 'pop']],
  paper: [[5.4, 'chime']],
  proof: [[1.8, 'tick'], [2.4, 'chime'], [6.2, 'low']],
  missed: [[0.9, 'tick'], [1.5, 'tick'], [2.1, 'tick'], [2.7, 'tick'], [3.6, 'low'], [4.8, 'whoosh'], [5.5, 'stamp'], [6.6, 'stamp'], [8.6, 'stamp'], [8.9, 'stamp']],
  book: [[1.4, 'page'], [3.9, 'page'], [6.1, 'chime']],
  photos: [[0.4, 'pop'], [0.6, 'pop'], [0.8, 'pop'], [1, 'pop'], [2.5, 'whoosh'], [4.8, 'whoosh']],
  languages: [[1.5, 'tick'], [2.7, 'tick'], [3.9, 'tick'], [5.1, 'tick']],
  board: [[0.9, 'tick'], [1.3, 'tick'], [1.7, 'tick'], [2.1, 'tick'], [3.6, 'whoosh'], [3.9, 'whoosh'], [4.2, 'whoosh'], [5.9, 'low'], [8.6, 'pop'], [9, 'whoosh'], [9.7, 'chime']],
  work: [[0.9, 'tick'], [1.35, 'tick'], [1.8, 'tick'], [2.25, 'tick'], [3.6, 'stamp'], [3.9, 'whoosh']],
  day: [[1.6, 'pop'], [2.4, 'tick'], [4.8, 'whoosh'], [5.6, 'tick'], [7, 'tick'], [8.4, 'tick'], [9.6, 'whoosh'], [11, 'chime']],
  small: Array.from({ length: 8 }, (_, i) => [0.9 + i * 0.6, 'pop']),
  nevers: [[0, 'stamp'], [3.6, 'stamp'], [7.2, 'stamp'], [10.8, 'stamp']],
  end: [[0.6, 'chime'], [6, 'chime']],
};
export const SOUNDS = [
  ...SCENES.slice(1).map((s) => ({ at: s.from - 0.3, sound: 'whoosh' as Sound })),
  ...Object.entries(CUES).flatMap(([id, list]) => list.map(([t, sound]) => ({ at: startOf(id as SceneId) + t, sound }))),
];
