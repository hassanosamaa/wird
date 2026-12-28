import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { STAGES, STAGE_DAYS, STAGE_PASS } from '@/journey/data/stages'
import { dayKey } from '@/store/sunan'

/**
 * Where the reader is in each journey of «رحلتي إلى الله». Every journey has
 * a part of its own and none reads another's. It stays on this phone, and
 * touches neither the points nor the medals.
 */
export interface StageRecord {
  /** Days on which all three tasks were done. */
  days: string[]
  today: { day: string; ids: string[] }
  challenge: boolean
  /** Most questions answered right in one go. */
  best: number
}
export interface Tadabbur { id: string; ref: string; text: string; at: number }
export interface SecretDeed { id: string; kind: string; note: string; at: number }
export interface Letter { id: string; text: string; at: number; opensAt: number; openedAt?: number; reflection?: string }
export interface QuitPlan {
  since: string
  triggers: string[]
  alternatives: string[]
  /** How each day went. */
  log: Record<string, 'held' | 'slip'>
  today: { day: string; ids: number[] }
}

export interface JourneyState {
  stages: Record<string, StageRecord>
  mirror: { day: string; answers: Record<string, 'yes' | 'no'> }
  tadabbur: Tadabbur[]
  secrets: SecretDeed[]
  moments: string[]
  scenes: Record<string, number>
  letters: Letter[]
  impact: string[]
  minuteDays: string[]
  /** Found at the first try, or not. */
  mistakes: Record<string, boolean>
  explored: Record<string, number[]>
  quit: QuitPlan | null
  /** The day whose hidden deed has been put away. Only the last: nothing is counted. */
  vanished: string

  toggleTask: (stage: string, task: string, all: number) => void
  setChallenge: (stage: string, done: boolean) => void
  scoreStage: (stage: string, right: number) => void
  answerMirror: (id: string, a: 'yes' | 'no') => void
  saveTadabbur: (ref: string, text: string) => void
  removeTadabbur: (id: string) => void
  addSecret: (kind: string, note: string) => void
  removeSecret: (id: string) => void
  readMoment: (id: string) => void
  chooseScene: (id: string, option: number) => void
  addLetter: (text: string, days: number) => Letter
  openLetter: (id: string) => void
  reflectLetter: (id: string, text: string) => void
  removeLetter: (id: string) => void
  toggleImpact: (key: string) => void
  finishMinute: () => void
  answerMistake: (id: string, right: boolean) => void
  explore: (topic: string, node: number) => void
  startQuit: (triggers: string[], alternatives: string[]) => void
  toggleQuitStep: (i: number) => void
  logQuit: (how: 'held' | 'slip') => void
  clearQuit: () => void
  vanish: () => void
}

const EMPTY_STAGE: StageRecord = { days: [], today: { day: '', ids: [] }, challenge: false, best: 0 }
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

/** That many days from now, by the calendar: right across a change of clocks. */
function daysAhead(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.getTime()
}

export const useJourney = create<JourneyState>()(
  persist(
    (set, get) => {
      const stage = (id: string, change: (r: StageRecord) => Partial<StageRecord>) =>
        set((s) => {
          const r = s.stages[id] ?? EMPTY_STAGE
          return { stages: { ...s.stages, [id]: { ...r, ...change(r) } } }
        })
      const letter = (id: string, change: Partial<Letter>) =>
        set((s) => ({ letters: s.letters.map((l) => (l.id === id ? { ...l, ...change } : l)) }))

      return {
        stages: {},
        mirror: { day: '', answers: {} },
        tadabbur: [],
        secrets: [],
        moments: [],
        scenes: {},
        letters: [],
        impact: [],
        minuteDays: [],
        mistakes: {},
        explored: {},
        quit: null,
        vanished: '',

        toggleTask: (id, task, all) => stage(id, (r) => {
          const day = dayKey()
          const ids = flip(r.today.day === day ? r.today.ids : [], task)
          const others = r.days.filter((d) => d !== day)
          return { today: { day, ids }, days: ids.length >= all ? [...others, day] : others }
        }),
        setChallenge: (id, challenge) => stage(id, () => ({ challenge })),
        scoreStage: (id, right) => stage(id, (r) => ({ best: Math.max(r.best, right) })),

        answerMirror: (id, a) => set((s) => {
          const day = dayKey()
          // Yesterday's answers go with yesterday: nothing about a slip is kept.
          return { mirror: { day, answers: { ...(s.mirror.day === day ? s.mirror.answers : {}), [id]: a } } }
        }),

        saveTadabbur: (ref, text) => set((s) => ({ tadabbur: [{ id: newId(), ref, text, at: Date.now() }, ...s.tadabbur] })),
        removeTadabbur: (id) => set((s) => ({ tadabbur: s.tadabbur.filter((t) => t.id !== id) })),

        addSecret: (kind, note) => set((s) => ({ secrets: [{ id: newId(), kind, note, at: Date.now() }, ...s.secrets] })),
        removeSecret: (id) => set((s) => ({ secrets: s.secrets.filter((x) => x.id !== id) })),

        readMoment: (id) => { if (!get().moments.includes(id)) set((s) => ({ moments: [...s.moments, id] })) },
        chooseScene: (id, option) => set((s) => ({ scenes: { ...s.scenes, [id]: option } })),

        addLetter: (text, days) => {
          const l: Letter = { id: newId(), text, at: Date.now(), opensAt: daysAhead(days) }
          set((s) => ({ letters: [l, ...s.letters] }))
          return l
        },
        openLetter: (id) => letter(id, { openedAt: Date.now() }),
        reflectLetter: (id, reflection) => letter(id, { reflection }),
        removeLetter: (id) => set((s) => ({ letters: s.letters.filter((l) => l.id !== id) })),

        toggleImpact: (key) => set((s) => ({ impact: flip(s.impact, key) })),
        finishMinute: () => {
          const day = dayKey()
          if (!get().minuteDays.includes(day)) set((s) => ({ minuteDays: [...s.minuteDays, day] }))
        },
        // The first answer stands: trying again is for learning, not for a mark.
        answerMistake: (id, right) => { if (!(id in get().mistakes)) set((s) => ({ mistakes: { ...s.mistakes, [id]: right } })) },
        explore: (topic, node) => {
          const seen = get().explored[topic] ?? []
          if (!seen.includes(node)) set((s) => ({ explored: { ...s.explored, [topic]: [...seen, node] } }))
        },

        startQuit: (triggers, alternatives) => set((s) => ({
          quit: s.quit
            ? { ...s.quit, triggers, alternatives }
            : { since: dayKey(), triggers, alternatives, log: {}, today: { day: '', ids: [] } },
        })),
        toggleQuitStep: (i) => set((s) => {
          if (!s.quit) return s
          const day = dayKey()
          return { quit: { ...s.quit, today: { day, ids: flip(s.quit.today.day === day ? s.quit.today.ids : [], i) } } }
        }),
        logQuit: (how) => set((s) => (s.quit ? { quit: { ...s.quit, log: { ...s.quit.log, [dayKey()]: how } } } : s)),
        clearQuit: () => set({ quit: null }),
        vanish: () => set({ vanished: dayKey() }),
      }
    },
    {
      name: 'wird-journey',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (s) => {
        if (s && s.mirror.day && s.mirror.day !== dayKey()) useJourney.setState({ mirror: { day: '', answers: {} } })
      },
    },
  ),
)

export const useStage = (id: string) => useJourney((s) => s.stages[id]) ?? EMPTY_STAGE
export const stageDone = (r: StageRecord | undefined) =>
  !!r && r.days.length >= STAGE_DAYS && r.challenge && r.best >= STAGE_PASS
/** How many stages are finished in order: the one after them is open. */
export const stagesDone = (stages: Record<string, StageRecord>) => {
  const i = STAGES.findIndex((x) => !stageDone(stages[x.id]))
  return i < 0 ? STAGES.length : i
}
/** Today's answers in the mirror, or none. */
const NONE = {}
export const useMirror = (): Record<string, 'yes' | 'no'> => useJourney((s) => (s.mirror.day === dayKey() ? s.mirror.answers : NONE))
