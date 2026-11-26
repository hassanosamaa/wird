"""
Normalising Arabic for comparison only — never for display.

Uthmani script (the reference text) and ordinary script (our notes) spell
many words differently. Two levels:
  norm()      drops vowel marks and Quranic signs, unifies alef/ya/ta-marbuta,
              and writes every hamza seat (أ إ ؤ ئ) the same way
  skeleton()  norm() with every alef, hamza and space dropped as well, so the
              two spellings of the same words meet
Spellings handled:
  ٱلصَّلَوٰةَ / الصلاة، سَوَّىٰهَا / سواها   dagger alef inside a word is an alef
  إِلَىٰ / إلى                              …but at a word's end the ى stays
  شَيْـًٔا / شيئا، مَسْـُٔولًا / مسئولا       hamza seats
  يَـٰلَيْتَنِى / يا ليتني                   joined words (skeleton drops spaces)
  نُحْىِ / نحيي، وَمَلَإِي۟هِۦ / وملئه       one ya for two; a ya riding a hamza
Small letters (ۦ ۧ ۥ ۨ) are sometimes real letters in ordinary script
(يُحْىِۦ / يحيي، نُـۨجِى / ننجي) and sometimes only a long vowel (بِهِۦ / به,
لَهُۥ / له); `small=True` reads them as letters, the default drops them, and
a checker should try both.
A quote is accepted when it matches at either level.
"""
import re

_MARKS = re.compile(r'[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640]')
_SMALL = {'\u06E6': 'ي', '\u06E7': 'ي', '\u06E5': 'و', '\u06E8': 'ن'}


def norm(s: str, small: bool = False) -> str:
    if small:
        for k, v in _SMALL.items():
            s = s.replace(k, v)
    # A letter carrying a dagger alef inside a word is an alef in ordinary
    # script; at the end of a word (إِلَىٰ، أَدْنَىٰ) the ى stays.
    s = re.sub('[ىوي]\u0670(?=[\u0621-\u064A])', 'ا', s)
    s = s.replace('\u0670', 'ا')
    s = _MARKS.sub('', s)
    s = re.sub('[ٱآ]', 'ا', s)
    s = re.sub('[أإؤئ]', 'ء', s)
    s = s.replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'[^\u0621-\u064A\s]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def skeleton(s: str, small: bool = False) -> str:
    # Spaces go too: the scripts join some words differently (يَـٰلَيْتَنِى / يا ليتني).
    s = norm(s, small)
    # نُحْىِ / نحيي (one ya for two), وَمَلَإِي۟هِۦ / وملئه (a ya riding the hamza)
    s = s.replace('يي', 'ي').replace('ءي', 'ء')
    return re.sub(r'\s+', '', s.replace('ا', '').replace('ء', ''))
