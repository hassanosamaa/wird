import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** Local calendar day, which is the day the reader is actually in. */
function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/**
 * How a task is ticked.
 *
 * Most are done or not. The prayers are five separate things that only
 * amount to a finished day together, so they are counted instead.
 */
export type TaskKind = 'check' | 'count'

/**
 * The four the app starts with.
 *
 * They are only a starting point — every one can be renamed or removed, and
 * what matters to one reader is not what matters to another. They keep their
 * own ids so the app can still recognise them: the wird knows how many pages
 * are set for today, and each one knows the screen it belongs to.
 */
export type BuiltinTask = 'morning' | 'evening' | 'wird' | 'prayers'

export interface DailyTask {
  id: string
  label: string
  kind: TaskKind
  /** How many it takes to count as done. Only meaningful for `count`. */
  target: number
  /** Set on the four the app ships with; absent on anything added since. */
  builtin?: BuiltinTask
}

export function defaultTasks(): DailyTask[] {
  return [
    { id: 'morning', label: 'أذكار الصباح', kind: 'check', target: 1, builtin: 'morning' },
    { id: 'evening', label: 'أذكار المساء', kind: 'check', target: 1, builtin: 'evening' },
    { id: 'wird', label: 'ورد القرآن', kind: 'check', target: 1, builtin: 'wird' },
    { id: 'prayers', label: 'الصلوات الخمس', kind: 'count', target: 5, builtin: 'prayers' },
  ]
}

interface DailyStore {
  tasks: DailyTask[]
  /** The day `progress` belongs to. */
  day: string
  /** Task id to how far it got today. */
  progress: Record<string, number>

  /** Today's progress, blank again once the date has turned over. */
  todayProgress: () => Record<string, number>
  toggle: (id: string) => void
  setCount: (id: string, n: number) => void

  addTask: (label: string) => void
  renameTask: (id: string, label: string) => void
  removeTask: (id: string) => void
  moveTask: (id: string, by: number) => void
  restoreDefaults: () => void
}

/**
 * The day's list, and how far through it the reader is.
 *
 * Ticked by hand rather than inferred. The app can see that a surah was opened
 * and that pages were turned, but not that the words were read — and a list
 * that congratulates someone for work they did not do is worse than no list.
 *
 * The list itself is kept; the ticks are cleared when the date turns over,
 * because a day's worship is that day's.
 */
export const useDaily = create<DailyStore>()(
  persist(
    (set, get) => ({
      tasks: defaultTasks(),
      day: today(),
      progress: {},

      todayProgress: () => (get().day === today() ? get().progress : {}),

      toggle: (id) =>
        set((s) => {
          const base = s.day === today() ? s.progress : {}
          return {
            day: today(),
            progress: { ...base, [id]: base[id] ? 0 : 1 },
          }
        }),

      setCount: (id, n) =>
        set((s) => {
          const base = s.day === today() ? s.progress : {}
          const task = s.tasks.find((t) => t.id === id)
          const top = task?.target ?? 1
          return {
            day: today(),
            progress: { ...base, [id]: Math.max(0, Math.min(top, n)) },
          }
        }),

      addTask: (label) =>
        set((s) => {
          const clean = label.trim()
          if (!clean) return s
          return {
            tasks: [
              ...s.tasks,
              {
                // Unique without a uuid library: the clock does not repeat.
                id: 'task-' + Date.now().toString(36),
                label: clean,
                kind: 'check' as const,
                target: 1,
              },
            ],
          }
        }),

      renameTask: (id, label) =>
        set((s) => {
          const clean = label.trim()
          if (!clean) return s
          return {
            tasks: s.tasks.map((t) => (t.id === id ? { ...t, label: clean } : t)),
          }
        }),

      removeTask: (id) =>
        set((s) => {
          const { [id]: _gone, ...rest } = s.progress
          return { tasks: s.tasks.filter((t) => t.id !== id), progress: rest }
        }),

      moveTask: (id, by) =>
        set((s) => {
          const from = s.tasks.findIndex((t) => t.id === id)
          const to = from + by
          if (from < 0 || to < 0 || to >= s.tasks.length) return s
          const tasks = [...s.tasks]
          const [moved] = tasks.splice(from, 1)
          tasks.splice(to, 0, moved)
          return { tasks }
        }),

      restoreDefaults: () => set({ tasks: defaultTasks() }),
    }),
    {
      name: 'islamic-daily',
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      /**
       * Version 1 held one fixed day — `{ state: { day, morning, evening,
       * wird, prayers } }` — with no list to edit. The four become the
       * starting list, and whatever was ticked today is carried across so
       * nobody loses a day's work to an update.
       */
      migrate: (persisted, version) => {
        if (version >= 2) return persisted as DailyStore
        const old = (persisted as { state?: Record<string, unknown> } | null)?.state
        const progress: Record<string, number> = {}
        if (old) {
          if (old.morning) progress.morning = 1
          if (old.evening) progress.evening = 1
          if (old.wird) progress.wird = 1
          if (typeof old.prayers === 'number') progress.prayers = old.prayers
        }
        return {
          tasks: defaultTasks(),
          day: typeof old?.day === 'string' ? old.day : today(),
          progress,
        } as DailyStore
      },
    }
  )
)
