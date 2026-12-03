import { showAlert } from '@/components/AppAlert'
import { LEVEL_NAME, MAX_LEVEL } from '@/games/worlds'
import { useGames } from '@/store/games'
import { syncPoints } from '@/store/points'

/** Asks first: the stages start over, the medals and points stay. */
export function startNextLevel(level: number, then: () => void) {
  const harder = level < MAX_LEVEL
  showAlert(
    harder ? `${LEVEL_NAME[level]}` : 'الرحلة من الأول',
    harder
      ? 'هتبدأ نفس المراحل من الأول بأسئلة أصعب. أوسمتك ونقطك مش هتضيع.'
      : 'هتبدأ نفس المراحل من الأول في أصعب مستوى. أوسمتك ونقطك مش هتضيع.',
    [
      { text: 'بعدين', style: 'cancel' },
      { text: 'يلا نبدأ', onPress: () => {
        // The level's last points written down before its stages are cleared.
        syncPoints()
        useGames.getState().levelUp()
        then()
      } },
    ],
  )
}

