"""
Splitting Uthmani text into words, for fawasil and keys.

The Quran.com Uthmani text carries marks that are not words: pause signs
(ۖ ۗ ۚ ۛ ۘ ۙ ۜ), the hizb rosette ۞ and the sajdah sign ۩. They stand as
tokens of their own between spaces, so a token made only of such marks is
dropped. Nothing else is touched: every word returned is exactly as it is in
the text.
"""

# Small high letters/signs used as pause marks, plus ۞ and ۩.
NON_WORD = set('ۖۗۘۙۚۛۜ۝۞۩') | {'۝', '۞', '۩'}


def words_of(ayah_text: str) -> list[str]:
    out = []
    for tok in ayah_text.split():
        if all(ch in NON_WORD for ch in tok):
            continue
        out.append(tok)
    return out
