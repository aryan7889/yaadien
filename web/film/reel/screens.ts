/** The app's pages that the reel photographs: how long each is seen, and how far it is scrolled. Every one starts 0.6 seconds early. */
export const SCREENS = { tell: { long: 3.4, scroll: 0 }, card: { long: 2.8, scroll: 0 }, missed: { long: 3, scroll: 0 }, album: { long: 2.8, scroll: 0 } } as const;
export type ScreenId = keyof typeof SCREENS;
export const PHONE = { width: 402, height: 874, scale: 2.4 };
