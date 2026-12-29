/** How large the app's window is when it is photographed. scale: how many pixels each of its points gets, so that the film can come closer. */
export const PLATES = { paper: { width: 1480, height: 832, scale: 1.8 }, book: { width: 2080, height: 960, scale: 1.25 } };
/** Where the postcard's buttons are, in the app's own points. */
export const SPOTS = { next: [950, 872], voice: [697, 490], download: [1300, 872] } as const;
