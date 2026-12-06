import React from 'react'
import type { Outcome, Round } from '@/games/worlds'
import { Scramble } from '@/components/games/Scramble'
import { WordSearch } from '@/components/games/WordSearch'
import { FillBlank } from '@/components/games/FillBlank'
import { Crossword } from '@/components/games/Crossword'
import { OrderCards } from '@/components/games/OrderCards'
import { MapPin } from '@/components/games/MapPin'
import { MatchPairs } from '@/components/games/MatchPairs'
import { Quiz } from '@/components/games/Quiz'

/** A round of any of the games, played to its end. */
/** `perQ`: seconds for each question of a quiz or a fill-the-blank; the other games are timed whole, by the level. */
export function Game({ round, quran, onDone, perQ }: { round: Round; quran: boolean; onDone: (o: Outcome) => void; perQ?: number | null }) {
  switch (round.kind) {
    case 'scramble': return <Scramble words={round.words} onDone={onDone} />
    case 'wordsearch': return <WordSearch words={round.words} onDone={onDone} />
    case 'fillblank': return <FillBlank items={round.items} quran={quran} onDone={onDone} perQ={perQ} />
    case 'crossword': return <Crossword clues={round.clues} onDone={onDone} />
    case 'order': return <OrderCards sets={round.sets} onDone={onDone} />
    case 'map': return <MapPin places={round.places} stories={round.stories} onDone={onDone} />
    case 'match': return <MatchPairs pairs={round.pairs} onDone={onDone} />
    case 'quiz': return <Quiz items={round.items} onDone={onDone} perQ={perQ} />
  }
}
