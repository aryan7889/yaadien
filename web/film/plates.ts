/** The app's screens that are photographed for the film. scene: where it is seen. from, to: which seconds of that scene. width, height: the
 *  app's window. scale: how many pixels each of its points gets, so that the film can come closer. */
export const PLATES = {
  paper: { scene: 'paper', from: -0.5, to: 10.1, width: 1480, height: 832, scale: 1.8 },
  book: { scene: 'book', from: -0.5, to: 10.1, width: 2080, height: 960, scale: 1.25 },
  missed: { scene: 'missed', from: 4.4, to: 24.5, width: 1600, height: 1040, scale: 1.4 },
  words: { scene: 'languages', from: -0.5, to: 7.7, width: 1600, height: 960, scale: 1.4 },
  sort: { scene: 'board', from: -0.5, to: 8.1, width: 1500, height: 900, scale: 1.45 },
  card: { scene: 'board', from: 7.6, to: 14.9, width: 1900, height: 960, scale: 1.3 },
  send: { scene: 'work', from: -0.5, to: 7.7, width: 1500, height: 960, scale: 1.4 },
  hears: { scene: 'day', from: -0.5, to: 5.4, width: 1480, height: 1040, scale: 1.4 },
  today: { scene: 'day', from: 4.6, to: 14.9, width: 1500, height: 1700, scale: 1.3 },
} as const;
export type PlateId = keyof typeof PLATES;
/** Where the postcard's buttons are, in the app's own points. The other screens write theirs down by themselves. */
export const SPOTS = { next: [950, 872], voice: [697, 490], download: [1300, 872] } as const;
