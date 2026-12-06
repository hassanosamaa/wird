import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { MAX_LEVEL, WORLDS, type WorldId } from '@/games/worlds'
import { GATE_MOVED_V3, GATE_SIZE } from '@/games/road'

interface GamesState {
  /** Best stars per stage id, at the current level; a stage with an entry has been passed. */
  stars: Record<string, number>
  /** The name written on the certificates. */
  name: string
  /** When each world was finished at the current level, epoch ms. */
  finishedAt: Partial<Record<WorldId, number>>
  /** The journey's level, 1 to 3: each one deals harder rounds over the same stages. */
  level: number
  /**
   * Each world's medal: the highest level it was finished at — 1 bronze,
   * 2 silver, 3 gold. Kept across levels: starting over never takes one away.
   */
  medals: Partial<Record<WorldId, number>>
  /** The hundred levels' road: the best medal won at each, 1 bronze to 3 gold. */
  path: Record<number, number>
  record: (stageId: string, stars: number) => void
  recordLevel: (level: number, tier: number) => void
  setName: (name: string) => void
  /** All five finished: the same stages again, harder, from the first. */
  levelUp: () => void
}

export const useGames = create<GamesState>()(
  persist(
    (set, get) => ({
      stars: {},
      name: '',
      finishedAt: {},
      level: 1,
      medals: {},
      path: {},
      recordLevel: (level, tier) => {
        const path = get().path ?? {}
        if (tier <= (path[level] ?? 0)) return
        set({ path: { ...path, [level]: tier } })
      },
      record: (stageId, stars) => {
        const best = Math.max(get().stars[stageId] ?? 0, stars)
        const next = { ...get().stars, [stageId]: best }
        // The world's last stage passed for the first time: that is the day on its certificate, and its medal.
        const world = WORLDS.find((w) => w.stages.some((s) => s.id === stageId))
        const finishedAt = { ...get().finishedAt }
        const medals = { ...get().medals }
        if (world && !finishedAt[world.id] && world.stages.every((s) => next[s.id] != null)) {
          finishedAt[world.id] = Date.now()
          medals[world.id] = Math.max(medals[world.id] ?? 0, get().level)
        }
        set({ stars: next, finishedAt, medals })
      },
      setName: (name) => set({ name }),
      levelUp: () => {
        const s = get()
        if (!journeyDone(s.stars)) return
        set({ level: Math.min(MAX_LEVEL, s.level + 1), stars: {}, finishedAt: {} })
      },
    }),
    {
      name: 'wird-games',
      storage: createJSONStorage(() => AsyncStorage),
      version: 3,
      // Before levels: whatever was finished was finished at the first one.
      migrate: (old, version) => {
        const s = (old ?? {}) as Partial<GamesState>
        if (version < 1) {
          const medals: Partial<Record<WorldId, number>> = {}
          for (const w of WORLDS) if (worldProgress(s.stars ?? {}, w.id).done) medals[w.id] = 1
          return { ...s, level: 1, medals, path: {} } as GamesState
        }
        let path = s.path ?? {}
        if (version < 3) {
          // Tajweed moved from the last gate to the second: carry every level with its gate.
          const moved: Record<number, number> = {}
          for (const [k, t] of Object.entries(path)) {
            const n = Number(k)
            const g = Math.floor((n - 1) / GATE_SIZE)
            const to = GATE_MOVED_V3[g]
            moved[to === undefined ? n : n + (to - g) * GATE_SIZE] = t
          }
          path = moved
        }
        return { ...s, path } as GamesState
      },
    },
  ),
)

/** Every world finished at the current level. */
export function journeyDone(stars: Record<string, number>): boolean {
  return WORLDS.every((w) => worldProgress(stars, w.id).done)
}

/**
 * A world opens once the one before it is finished: القرآن, then الأنبياء,
 * then السيرة, الحديث and العبادات. The first is always open.
 */
export function worldOpen(stars: Record<string, number>, worldId: WorldId): boolean {
  const i = WORLDS.findIndex((w) => w.id === worldId)
  if (i <= 0) return true
  return worldProgress(stars, WORLDS[i - 1].id).done
}

/** A stage opens once the one before it is passed, in a world that is open; the first is open with its world. */
export function isOpen(stars: Record<string, number>, worldId: WorldId, index: number): boolean {
  if (!worldOpen(stars, worldId)) return false
  if (index === 0) return true
  const world = WORLDS.find((w) => w.id === worldId)
  const prev = world?.stages[index - 1]
  return !!prev && stars[prev.id] != null
}

export function worldProgress(stars: Record<string, number>, worldId: WorldId) {
  const world = WORLDS.find((w) => w.id === worldId)!
  const passed = world.stages.filter((s) => stars[s.id] != null).length
  const earned = world.stages.reduce((sum, s) => sum + (stars[s.id] ?? 0), 0)
  return { passed, total: world.stages.length, earned, max: world.stages.length * 3, done: passed === world.stages.length }
}
