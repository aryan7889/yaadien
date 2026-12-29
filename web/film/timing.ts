/** The film's clock. Everything sits on the music: 100 beats a minute, so one bar is 2.4 seconds. The pictures and the music both read this. */
export const BAR = 2.4, BEAT = 0.6, FPS = 60, W = 1920, H = 1080;
/** [scene, bars]. */
export const PLAN = [
  ['problem', 6], ['dark', 2], ['quotes', 4], ['sky', 2], ['logo', 2], ['ways', 3], ['alone', 3], ['paper', 4], ['proof', 4], ['missed', 10], ['book', 4],
  ['photos', 3], ['languages', 3], ['board', 6], ['work', 3], ['day', 6], ['small', 6], ['nevers', 6], ['end', 5],
] as const;
export type SceneId = (typeof PLAN)[number][0];
let bar = 0;
export const SCENES = PLAN.map(([id, bars]) => { const from = bar * BAR; bar += bars; return { id, from, to: bar * BAR }; });
export const LENGTH = bar * BAR;
export const startOf = (id: SceneId) => SCENES.find((s) => s.id === id)!.from;

/** Sounds that belong to something seen: [seconds into the scene, sound]. */
export type Sound = 'pop' | 'whoosh' | 'tick' | 'chime' | 'page' | 'off' | 'low' | 'stamp';
const CUES: Partial<Record<SceneId, [number, Sound][]>> = {
  problem: [[2, 'whoosh'], [4.35, 'low'], [5.9, 'whoosh'], [7.2, 'page'], [7.25, 'stamp'], [10.1, 'whoosh'], [11.7, 'low'], [13.3, 'off']],
  dark: [[2.4, 'off']],
  sky: [[1.2, 'chime']],
  logo: [[0, 'chime'], [0.1, 'low']],
  ways: [[0.5, 'pop'], [0.8, 'pop'], [1.1, 'pop']],
  alone: [[0.6, 'pop'], [0.8, 'pop'], [1, 'pop'], [1.2, 'pop']],
  paper: [[5.4, 'chime']],
  proof: [[1.8, 'tick'], [2.4, 'chime'], [6.2, 'low']],
  missed: [[0.9, 'tick'], [1.5, 'tick'], [2.1, 'tick'], [2.7, 'tick'], [3.6, 'low'], [4.6, 'whoosh'], [7, 'page'], [8.3, 'pop'], [8.7, 'tick'], [9.8, 'pop'], [10.5, 'pop'], [11.7, 'stamp'], [12.7, 'whoosh'], [14, 'page'], [15, 'pop'], [15.4, 'pop'], [15.9, 'chime'], [17, 'whoosh'], [17.9, 'page'], [18.8, 'pop'], [20.3, 'whoosh'], [21.2, 'page'], [22.1, 'chime']],
  book: [[1.4, 'page'], [3.9, 'page'], [6.1, 'chime']],
  photos: [[0.4, 'pop'], [0.6, 'pop'], [0.8, 'pop'], [1, 'pop'], [2.5, 'whoosh'], [4.8, 'whoosh']],
  languages: [[1.5, 'tick'], [2.7, 'tick'], [3.9, 'tick'], [5.1, 'tick']],
  board: [[0.9, 'pop'], [1.2, 'pop'], [1.5, 'pop'], [1.7, 'tick'], [2.95, 'low'], [3.9, 'page'], [5.3, 'tick'], [6.3, 'tick'], [6.85, 'whoosh'], [7.6, 'chime'], [9.7, 'page'], [11.2, 'tick']],
  work: [[1.1, 'tick'], [1.65, 'tick'], [2.2, 'tick'], [2.75, 'tick'], [3.9, 'stamp'], [4.1, 'whoosh'], [4.8, 'chime']],
  day: [[1.8, 'tick'], [2.4, 'low'], [3.5, 'tick'], [4.6, 'whoosh'], [5.8, 'tick'], [7.1, 'pop'], [8.4, 'pop'], [9.1, 'whoosh'], [11.2, 'chime']],
  small: [[0.45, 'whoosh'], [0.5, 'pop'], [1.3, 'pop'], [1.55, 'tick'], [2.9, 'pop'], [3.7, 'pop'], [5.3, 'pop'], [6.1, 'pop'], [7.7, 'pop'], [8.5, 'pop'], [10.1, 'whoosh'], [11, 'chime']],
  nevers: [[0.6, 'low'], [1.5, 'stamp'], [3.6, 'page'], [4.7, 'tick'], [5.6, 'chime'], [7.6, 'low'], [9.4, 'chime'], [11.25, 'stamp'], [11.6, 'stamp'], [11.95, 'stamp'], [12.45, 'chime']],
  end: [[0.6, 'chime'], [6, 'chime']],
};
export const SOUNDS = [
  ...SCENES.slice(2).map((s) => ({ at: s.from - 0.3, sound: 'whoosh' as Sound })),
  ...Object.entries(CUES).flatMap(([id, list]) => list.map(([t, sound]) => ({ at: startOf(id as SceneId) + t, sound }))),
];
