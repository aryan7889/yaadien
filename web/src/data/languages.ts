/** What Sarvam can hear live. The codes are those of its realtime page; server/live.py has the same list. */
export const STORY_LANGUAGES = [
  ['auto', 'Detect my language'], ['hi-IN', 'Hindi'], ['en-IN', 'English'], ['bn-IN', 'Bengali'], ['gu-IN', 'Gujarati'],
  ['kn-IN', 'Kannada'], ['ml-IN', 'Malayalam'], ['mr-IN', 'Marathi'], ['pa-IN', 'Punjabi'], ['ta-IN', 'Tamil'],
  ['te-IN', 'Telugu'], ['ur-IN', 'Urdu'], ['or-IN', 'Odia'], ['as-IN', 'Assamese'], ['ne-IN', 'Nepali'],
  ['kok-IN', 'Konkani'], ['ks-IN', 'Kashmiri'], ['sd-IN', 'Sindhi'], ['sa-IN', 'Sanskrit'], ['sat-IN', 'Santali'],
  ['mni-IN', 'Manipuri'], ['brx-IN', 'Bodo'], ['mai-IN', 'Maithili'], ['doi-IN', 'Dogri'],
] as const;

/** What the family's words can be read in, each in its own script. Sarvam translates; server/translation.py checks the codes. */
export const READING_LANGUAGES = [
  ['as-IN', 'Assamese', 'অসমীয়া'], ['bn-IN', 'Bengali', 'বাংলা'], ['brx-IN', 'Bodo', 'बर\''], ['doi-IN', 'Dogri', 'डोगरी'],
  ['en-IN', 'English', ''], ['gu-IN', 'Gujarati', 'ગુજરાતી'], ['hi-IN', 'Hindi', 'हिन्दी'], ['kn-IN', 'Kannada', 'ಕನ್ನಡ'],
  ['ks-IN', 'Kashmiri', 'کٲشُر'], ['kok-IN', 'Konkani', 'कोंकणी'], ['mai-IN', 'Maithili', 'मैथिली'], ['ml-IN', 'Malayalam', 'മലയാളം'],
  ['mni-IN', 'Manipuri', 'ꯃꯩꯇꯩꯂꯣꯟ'], ['mr-IN', 'Marathi', 'मराठी'], ['ne-IN', 'Nepali', 'नेपाली'], ['or-IN', 'Odia', 'ଓଡ଼ିଆ'],
  ['pa-IN', 'Punjabi', 'ਪੰਜਾਬੀ'], ['sa-IN', 'Sanskrit', 'संस्कृतम्'], ['sat-IN', 'Santali', 'ᱥᱟᱱᱛᱟᱲᱤ'], ['sd-IN', 'Sindhi', 'सिन्धी'],
  ['ta-IN', 'Tamil', 'தமிழ்'], ['te-IN', 'Telugu', 'తెలుగు'], ['ur-IN', 'Urdu', 'اردو'],
] as const;
