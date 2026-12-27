/** Which background fits a title and the words said so far. Plain word lists: instant, free, and nothing leaves the device. */
export type Place = 'hills' | 'sea' | 'city';
export type Weather = 'clear' | 'snow' | 'rain';
export type Time = 'day' | 'evening' | 'night';
/** festive: Diwali. It has lanterns and no moon, because Diwali is the night of the new moon. */
export interface Mood { place: Place; weather: Weather; time: Time; festive: boolean }

const SNOWY = 'shimla manali kashmir gulmarg leh ladakh auli kufri rohtang spiti sikkim शिमला मनाली कश्मीर लद्दाख';
const PLACES: Record<Place, string> = {
  hills: `${SNOWY} hill hills mountain mountains trek trekking camp camping mussoorie nainital darjeeling ooty munnar pahad pahaad village gaon पहाड़ पहाड़ों गाँव गांव`,
  sea: 'sea beach beaches ocean island goa kerala kochi alleppey andaman pondicherry houseboat boat samundar समुद्र समंदर गोवा केरल',
  city: 'city mumbai delhi bombay bangalore bengaluru kolkata chennai hyderabad pune office college school metro mall wedding shaadi shehar शहर मुंबई दिल्ली शादी',
};
const WEATHERS: Record<Weather, string> = { snow: 'snow snowfall snowing snowy baraf barf बर्फ बर्फबारी', rain: 'rain rainy raining rained monsoon storm baarish barish बारिश बरसात', clear: 'summer sunny sunshine garmi गर्मी धूप' };
const TIMES: Record<Time, string> = {
  day: 'morning noon afternoon daytime sunny sunshine sunrise breakfast lunch picnic subah dopahar सुबह दोपहर धूप',
  evening: 'evening sunset dusk shaam sham शाम', night: 'night midnight nights tonight stars moon campfire bonfire dinner raat रात आधी',
};
const FESTIVE = 'diwali deepavali deepawali diya diyas दिवाली दीवाली दीपावली दीये'.split(' ');
const NOT = new Set('no not never without didn\'t wasn\'t don\'t nahi nahin नहीं न'.split(' '));

const wordsOf = (text: string) => text.toLowerCase().normalize('NFC').replace(/’/g, "'").split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean);
/** The last word of a list that was said and not denied: the story has moved on to there. */
function last<K extends string>(words: string[], lists: Record<K, string>): K | null {
  const sets = (Object.keys(lists) as K[]).map((key) => [key, new Set(lists[key].normalize('NFC').split(' '))] as const);
  for (let i = words.length - 1; i >= 0; i--) {
    const found = sets.find(([, set]) => set.has(words[i]!));
    // English says "not" before the word, Hindi often after it.
    if (found && ![...words.slice(Math.max(0, i - 3), i), ...words.slice(i + 1, i + 3).filter((w) => /नहीं|nahi/.test(w))].some((w) => NOT.has(w))) return found[0];
  }
  return null;
}
/** Work boards, and anything the app is not sure about. */
export const CALM: Mood = { place: 'hills', weather: 'clear', time: 'evening', festive: false };
/** The title sets the scene, and the story changes it. */
export function moodOf(title: string, story = ''): Mood {
  const t = wordsOf(title), s = wordsOf(story), festive = [...t, ...s].some((w) => FESTIVE.includes(w));
  return {
    place: last(t, PLACES) ?? last(s, PLACES) ?? (festive ? 'city' : 'hills'),
    weather: last(s, WEATHERS) ?? last(t, WEATHERS) ?? (last(t, { snow: SNOWY }) ? 'snow' : 'clear'),
    time: last(s, TIMES) ?? last(t, TIMES) ?? (festive ? 'night' : t.includes('day') || t.includes('din') || t.includes('दिन') ? 'day' : 'evening'),
    festive,
  };
}
